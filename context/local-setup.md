# Local setup (macOS, Apple silicon)

## Node

The server and client both run on Node 26, the system Node here, and
`.nvmrc` says 26. Node 22 works too. Node 26 used to crash the server:
`jsonwebtoken`'s dependency `buffer-equal-constant-time` uses the removed
`SlowBuffer`. The server no longer uses `jsonwebtoken` for that reason, so
don't add it back.

## Database

`docker compose up` doesn't work on this machine: the `postgis/postgis` image
has no arm64 build, and port 5432 is used by another project. The database
runs as its own container instead:

- name `realestate-db-dev`
- image `postgis/postgis`, run with `--platform linux/amd64`
- published on `127.0.0.1:5434`

If it stops, run `docker start realestate-db-dev`. `server/.env` →
`DATABASE_URL` points at it.

## Running

```bash
cd server && npm run dev   # API on :3030 (PORT in server/.env)
cd client && npm run dev   # site on http://localhost:3000
```

`npm run dev` on the server prints a burst of "nodemon restarting" lines while
`tsc -w` writes `dist/`. That's harmless.

## Environment variables

`server/.env`, documented in `server/.env.example`:

| Variable | Needed for | Without it |
|---|---|---|
| `DATABASE_URL`, `PORT` | everything | the server won't start |
| `ANTHROPIC_API_KEY` | AI search | the endpoint answers 503 and the client falls back to a place search |
| `MAPBOX_ACCESS_TOKEN` | turning places into locations | no place becomes a location filter |
| `TRUST_PROXY` | rate limits behind a proxy | every visitor shares the proxy's budget. Use `true`, a hop count or subnets |
| `COGNITO_USER_POOL_ID`, `COGNITO_USER_POOL_CLIENT_ID` | signed-in routes (`/tenants`, `/managers`, applications, leases, creating listings) | those routes answer 503. Same values as the client's Cognito variables |
| `CDN_BUCKET_NAME`, `AWS_REGION` | `npm run seed:photos` only | |

`client/.env.local`:
- `NEXT_PUBLIC_API_BASE_URL`, for example `http://localhost:3030`
- `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN`, currently a placeholder, so `/search`
  shows no map tiles
- `NEXT_PUBLIC_AWS_COGNITO_USER_POOL_ID` and
  `NEXT_PUBLIC_AWS_COGNITO_USER_POOL_CLIENT_ID`, for sign-in

## Seed data

- `npm run seed:generate` writes the 81 sample Los Angeles listings to
  `server/prisma/seedData/`. It is deterministic: the generator uses a fixed
  seed.
- `npm run seed` loads them. It doesn't read `.env` on its own, so run
  `set -a && source .env && set +a` first. It refuses to run against
  anything but a local database.
- Listing and hero photos point at the CDN, and return 403 until someone runs
  `npm run seed:photos` with AWS credentials.
