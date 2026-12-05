# Architecture

## Layout

```
client/   Next.js 15 (App Router), React 19, RTK Query, Tailwind 3
  src/app/page.tsx                 renders the landing page at /
  src/app/(nondashboard)/landing/  landing page: sections, search bars, motion
  src/app/(nondashboard)/search/   /search: map, listings, filters bar and panel
  src/app/(dashboard)/             manager and tenant dashboards
  src/hooks/useLiveIntent.ts       reads a sentence live while the visitor types
  src/lib/searchIntent.ts          AI answer → search filters and /search URL
  src/lib/searchParams.ts          /search URL ↔ filters
  src/state/                       Redux store; filters live in state.global.filters
server/   Express 5, Prisma, PostgreSQL with PostGIS
  src/ai/                          Claude parser, sanitiser, geocoder, LRU cache, eval
  src/controllers/aiControllers.ts POST /ai/search-intent handler
  src/routes/aiRoutes.ts           rate limits in front of that handler
  src/lib/propertyFilters.ts       builds the SQL WHERE for GET /properties
  src/middleware/authMiddleware.ts verifies the Cognito ID token, then checks the role
  prisma/                          schema, migrations, seed data and its generator
docs/     spec, plan and photo credits
```

## The AI search, end to end

1. The visitor types into a search bar on the landing page (`AskBar.tsx`).
   About 600 ms after they stop typing, `useLiveIntent` sends the sentence
   to `POST /ai/search-intent`. Only one request is in flight at a time, and
   a late answer for an older sentence is dropped.
2. The server checks the cache first. Answers already cached don't count
   against the rate limit (10 a minute, 100 a day per IP). On a miss, it
   asks Claude (`claude-opus-5-5`, low effort, structured output, 5 s
   timeout, no retries) for filters plus the exact phrases that produced them.
3. `sanitizeIntent` removes anything that wouldn't really filter:
   - phrases that aren't in the sentence;
   - `beds: 0`, because beds is a minimum;
   - `petsAllowed: false`, because only `true` is sent as a filter.
   It also clamps numbers to sane ranges.
4. If there's a place, the server geocodes it with Mapbox. A place that
   doesn't geocode loses its chip, and that answer isn't cached.
5. The answer `{filters, phrases, location}` lights up the words and chips in
   the bar. The rest of the landing page then updates around the new
   sentence: the section that shows how it was read, and the listings section.
6. Pressing Search puts the filters into Redux and goes to `/search?…`. If
   Claude is unavailable (503 or 429), the client geocodes the whole sentence
   as a place instead. If nothing usable comes back, it shows a note and
   stays on the page.

## Conventions

- Coordinates are always `[lng, lat]`, in the client, the server and the
  WKT `POINT(lng lat)`.
- `GET /properties` takes `beds` (a minimum), `priceMax`, `highlights`,
  `petsAllowed=true`, and `latitude`/`longitude`/`radiusKm`. Without
  `radiusKm` the radius is 1000 km.
- The landing page's motion uses GSAP, ScrollTrigger and Lenis.
  `landing/motion.ts` registers the plugins, holds the motion preferences,
  the Lenis instance, `scrollToSection` and `holdInView`. Every section that
  builds ScrollTriggers imports it.
- Tests use Vitest on both sides (`npm test`). Client tests run in jsdom,
  with setup in `client/src/test/setup.ts`.
