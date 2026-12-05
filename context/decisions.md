# Decisions that still matter

Earlier choices that constrain future work. The full set from the build is
in the git history of `feat/ai-landing` and in the plan.

- **The landing demo sentence is backed by the seed data.** The sentence is
  "a quiet 2-bed near downtown under $2k, dog friendly". The seed has:
  - 10 Downtown apartments that match it (`DEMO_MATCHES_IN_DOWNTOWN`);
  - 5 near misses that each fail exactly one criterion (`DEMO_NEAR_MISSES`).
  So removing any one of its filters on `/search` changes the count from 10
  to 11. `seedData.test.ts` enforces this. Keep it true when editing the
  generator.
- **No invented ratings.** Seed listings have rating 0 and no reviews.
- **A chip must narrow the results.** The server sanitiser drops any filter
  that wouldn't narrow anything, and the client shares a sentence with the
  page only if it has real filters. New filter types need the same rule.
- **The demo sentence never goes to the API.** Its answer is fixed in
  `landing/demo.ts`.
- **Search reuses the live answer** for the same text rather than paying for
  a second Claude call.
- **The opening sequence can't trap the page.** A CSS rule hides the loading
  screen after 8 s even without JavaScript. Once JavaScript runs, a 12 s
  timer takes over. With reduced motion there is no intro, no Lenis and no
  pinned sections.
- **`client/.npmrc` sets `legacy-peer-deps=true`**, because Lenis lists
  `@nuxt/kit` as an optional peer and npm fails on `jiti` otherwise.
  `vite` and `@testing-library/dom` are pinned as dev dependencies so they
  stay in the lockfile. An `overrides` entry would be the cleaner fix.
- **Hero photo** is manifest #104, not the prototype's, because the
  prototype's photo had no photographer credit. Credits are in
  `docs/photo-credits.md`.
