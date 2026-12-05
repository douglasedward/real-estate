# Open items

## Security

- **Auth tokens are not verified.** `authMiddleware` decodes the JWT payload
  but never checks the signature, and the old `jwt.decode` didn't either.
  Anyone can hand-craft a token with any `sub` and
  `"custom:role": "manager"`. Fix: verify against the Cognito user pool with
  `aws-jwt-verify`, which has no dependencies and runs on Node 26. That needs
  the user pool ID and the app client ID on the server.
- **No overall ceiling on Claude spend.** CORS is open and the limits are
  per IP only. A process-wide daily cap would be cheap insurance.

## Bugs

- **`createProperty` swaps the coordinates:** `ST_MakePoint(latitude,
  longitude)` in `server/src/controllers/propertyControllers.ts`. PostGIS
  wants (lng, lat), so new listings land in the wrong place.
- **`/landing` is still a live route.** It renders the new landing page
  inside the old layout, with two navs. Redirect it to `/` or move the folder.
- **Search on the landing page keeps going after the visitor leaves.** It can
  pull them off `/signin` when the answer arrives, and a double Enter sends
  two calls.
- **After a 429, live reading stops with no message.**
- On `/search`, the full filters panel drops edits that haven't been applied
  when the filters change elsewhere.
- AI values with no matching option show as blank dropdowns, for example
  `baths: 1.5` or `priceMin: 2160`.
- With JavaScript off or the API down, the listings section on the landing
  page is an empty full-screen block.
- Lowercasing can change a string's length (Turkish "İ"), which can shift
  phrase highlighting.
- In development, React warns about the inline intro script when you navigate
  to `/` from inside the app.
- No test checks the CSS rule that hides the loading screen.

## Not done yet

- **Run the prompt eval against real Claude** (`npm run eval:intent`) and the
  endpoint smoke test. Record latency and stop reasons, and check that
  `max_tokens: 4096` is enough. Do this before relying on the AI search.
- **Upload the seed and hero photos** with `npm run seed:photos`.
- **Check the landing page on a real phone** at 390 px wide.
- **Put a real Mapbox token** in `client/.env.local`.

## Housekeeping

- The `@fortawesome/*` packages in the client are unused.
- `client/tsconfig.tsbuildinfo` is untracked and probably belongs in
  `.gitignore`.
