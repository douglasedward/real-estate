# AI search and landing page redesign: design

Date: 2026-12-05
Status: approved (2026-12-05)

## Why

Rentify is a portfolio piece. The audience is hiring managers for frontend and
product engineering roles, who give it about two minutes: they open the landing
page, try one thing, and maybe read the code. The redesign has to say *this
person builds AI-native interfaces that feel great, on top of a real full-stack
system*. The AI must be real, not mocked. The visible craft is the priority.

## Goals

- One standout AI feature, done well: **plain-language search**. A visitor types
  a sentence ("quiet 2-bed near downtown under $2k, dog friendly"). Claude turns
  it into structured filters, and the existing search runs them.
- A landing page that shows off that feature, at Awwwards level of craft, in the
  **Cinematic** direction the user picked.
- One concept running through the whole page: **the sentence is the main
  character**. One sentence travels through every section, and each section
  turns it into something else.

## Non-goals

- AI anywhere else (no chat sidebar, no AI listing writer, no "ask about this
  listing"). A supporting feature can come later, only once this one is
  polished.
- Redesigning the dashboards, the search page or the property page. They keep
  their current look; only the landing page changes.
- Real-renter conversion work (SEO, analytics, A/B testing).

## Anti-goals (a failure even if it works)

- The page reads as a template: hero, three icon cards, call to action.
- The AI looks fake: chips that don't actually filter anything, or results
  that ignore the sentence.
- The motion makes the page heavy or janky, or hides content when scripts fail
  or reduced motion is on.
- A public endpoint that anyone can use to run up the Claude bill.

## The reference

`docs/superpowers/specs/assets/2026-12-05-landing-prototype.html` is the
approved prototype: one self-contained file built with GSAP, ScrollTrigger and
Lenis. **Its look, pacing and motion are the spec.** Open it and scroll.
Everything below describes what has to carry over into the Next.js app and what
changes on the way.

## Approaches considered

**Where Claude reads the sentence**

- **A. A new endpoint on the Express server (chosen).** It keeps the API key
  with the other backend secrets and all backend logic in one place, and it
  reuses the existing search.
- B. A Next.js route handler. Slightly quicker to set up, but backend logic
  would be split across two places.

**The motion library for the landing page**

- **A. GSAP + ScrollTrigger + Lenis, as in the prototype (chosen).** Proven by
  the prototype, and good at pinned, scrubbed and position-to-position (FLIP)
  sequences. GSAP is free, plugins included. Loaded on the landing page only.
- B. framer-motion only (already installed). No new libraries, but pinned
  scrubbed sequences are much harder to build with it, and the feel would have
  to be rebuilt rather than ported.

**What the hero demo runs on.** There was only one sensible option: the opening
sequence plays a scripted sentence whose parse result is fixed in the code
(instant, no API cost). Claude is called only when a visitor submits their own
sentence.

## Design

### 1. AI parse endpoint (server)

`POST /ai/search-intent`, public, no auth.

- **Request:** `{ text: string }`, trimmed, 3 to 280 characters. Anything else
  returns 400.
- **Model call:** `@anthropic-ai/sdk` (new server dependency, plus `zod`),
  `client.messages.parse` with `output_config.format: zodOutputFormat(Schema)`.
  The response is then guaranteed to match the schema.
  - Model: `claude-opus-5-5` with `output_config.effort: "low"`. A short system
    prompt explains the fields and tells the model to extract only what the
    sentence actually says.
  - Refusal fallback enabled (`betas: ["server-side-fallback-2026-07-01"]`,
    `fallbacks: "default"`). Check `stop_reason` before reading the result.
  - Keep the system prompt fixed, with no timestamps, so it can be cached.
- **The schema is built from the database's own fields and enums,** so the
  model can only produce filters the database can run:
  - `beds`, `baths`: number or null
  - `priceMin`, `priceMax`: number or null (monthly). "Around $2,400" becomes a
    ±10% range.
  - `propertyType`: `PropertyType` enum or null
  - `amenities`: array of `Amenity` enum values
  - `highlights`: array of `Highlight` enum values ("quiet" becomes
    `QuietNeighborhood`, "near the metro" `CloseToTransit`, "a view"
    `GreatView`, "renovated" `RecentlyRenovated`)
  - `petsAllowed`: boolean or null
  - `place`: string or null (the place as the visitor wrote it, e.g.
    "downtown")
  - `nearness`: `"walking" | "near" | "anywhere"` or null, which sets the
    search radius
  - `phrases`: array of `{ text, field, label }`. `text` must be an exact
    substring of the input, `field` is one of the fields above, and `label` is
    the human chip text ("Up to $2,000/mo"). These drive the highlighted words
    and the chips in the interface.
- **Place to coordinates:** the server geocodes `place` with Mapbox (the same
  geocoding API the hero uses today; the server needs its own
  `MAPBOX_ACCESS_TOKEN`), biased to the default city, and returns
  `coordinates: [lng, lat]` and `radiusKm` (walking 1, near 3, anywhere 15).
- **Response:** `{ filters, phrases, location: { label, coordinates, radiusKm } | null }`.
- **Validation after the model:** drop any phrase whose `text` isn't an exact
  substring of the input, and clamp numbers to sane ranges.
- **Protection:** per-IP rate limit (`express-rate-limit`, about 10 per minute
  and 100 per day per IP), plus a small in-memory LRU cache keyed on the
  normalised text. Log token usage per call.
- **Failure behaviour:** if Claude errors, times out (5 s) or refuses, return
  503. The client then falls back to today's behaviour (geocode the whole text
  as a location), so search never dead-ends.

### 2. Search changes (server and client)

`getProperties` gains:

- `petsAllowed=true` (filters on `isPetsAllowed`)
- `highlights=A,B` (`p.highlights @> ...`, the same pattern as amenities)
- `radiusKm`. Today the radius is hard-coded to **1000 km**, so "near
  downtown" would narrow nothing. Default to the current value when the
  parameter is absent, so existing callers don't change.

On the client:

- `FiltersState` gains `petsAllowed: boolean | null`, `highlights: string[]`
  and `radiusKm: number | null`.
- `api.getProperties` passes the new fields.
- The search page's URL parsers accept them.
- The full filters panel shows pets and highlights, so filters set by the AI
  stay visible and editable after you land on `/search`.

Pre-existing bug to fix along the way: the current hero dispatches
`coordinates: [lat, lng]` and puts `lat`/`lng` in the URL, but the search page
reads a `coordinates` parameter and the API expects `[lng, lat]`. The new flow
must send `coordinates` as `lng,lat` in the URL.

### 3. Demo data (server seed)

The current seed has 10 properties, one per city, with placeholder photo links
(`example.com/...`). With real search, most sentences would return 0 or 1
homes, and the full-screen listings section would have no photos. Replace it:

- About **80 properties in Los Angeles** (the app's default city), spread
  across 8 to 10 neighbourhoods (Downtown, Silver Lake, Echo Park, Koreatown,
  Santa Monica, Venice, Pasadena, West Hollywood, Highland Park, Culver City)
  with real coordinates inside each one.
- Attributes spread so that ordinary sentences return believable results (5 to
  30 matches): prices from about $1,300 to $6,000, studios to 4 beds, roughly
  half pet-friendly, and varied amenities, highlights and property types.
  "Quiet", "near the metro", "renovated" and "view" must each match a decent
  share of listings.
- Honest names and descriptions, written as sample listings. No invented
  reviews or ratings beyond what the schema already seeds.
- Photos: 3 to 4 per property from Unsplash (free licence), interiors and
  exteriors that suit each property type, uploaded to the CloudFront CDN under
  `realestate/seed/`. Keep a list of sources with credits. The footer credits
  Unsplash.
- Managers, tenants, applications and leases are re-seeded to point at the new
  properties.
- The seed only runs against local or freshly created databases. Never point
  it at a deployed database that holds real listings.

### 4. Landing page (client)

The prototype, ported into the existing landing route. The components replace
the current files in `client/src/app/(nondashboard)/landing/`. `app/page.tsx`
keeps rendering it at `/`.

Sections, in order (copy as in the prototype unless noted):

1. **Opening sequence.** A counter runs while the words of the sentence
   assemble. The black screen wipes upward, and the sentence travels into the
   search bar. Plays once per session (`sessionStorage`); later visits get a
   short fade instead. Skipped entirely with reduced motion.
2. **Hero.** Full-bleed photo with a slow drift and a slight shift that follows
   the mouse. The headline "Describe it. / We'll find it." has its lines slide
   up. Supporting sentence, the glowing glass search bar, and chips that appear
   as phrases light up. The search bar is a real input. A typed sentence is
   sent to the endpoint about 600 ms after the visitor stops typing (with a
   "Reading…" state), so highlights and chips update live. Submitting goes to
   `/search` with the filters in the URL. Live parsing keeps at most one
   request in flight and drops stale ones. If the rate limit is hit, live
   parsing stops and only Search triggers a call.
3. **"It reads like a person."** Pinned and scrubbed by scroll. Phrases lift out
   of the sentence, fly to labelled rows and turn into the tidied-up value. Then
   the match count appears. It is rebuilt with the visitor's own sentence after
   they submit one on the landing page.
4. **"N homes said yes."** Pinned. The first photo opens from a small rectangle
   to full screen, then the listings run sideways, with a slight shift inside
   each photo. Each listing shows which parts of the sentence it matched. The
   cursor becomes a "View" disc, and each listing links to `/search/[id]`.
5. **Close.** Full coral section, the headline grows as it arrives, and the
   search bar holds the current sentence.
6. **Footer.** Giant "rentify" wordmark, copyright, photo credits, back to top.

Across the page: smooth scrolling (Lenis), custom cursor (fine pointers only),
buttons that pull toward the cursor, film grain, and a nav that hides when
scrolling down.

**Landing-only nav.** The current `Navbar` is shared with the dashboards.
Make a separate transparent landing nav (wordmark, How it works, Listings, For
managers, Sign in / Sign up, or Dashboard when signed in) and leave `Navbar`
untouched.

**Real data.** The "Available now" listings and the match count come from
`getProperties`, with the scripted sentence's fixed filters for the default
state and the visitor's filters after a submit. If fewer than 3 properties
match, fill the remaining slots with the newest listings and leave them without
matched chips. The count is the real result count.

**Technical.**

- The landing page is a client component tree. GSAP and Lenis are imported only
  there, and every timeline is created in `useGSAP`/`useLayoutEffect` with
  cleanup on unmount.
- `ScrollTrigger.refresh()` after fonts and images load. Re-measure the flying
  phrases on refresh, as the prototype does.
- Fonts via `next/font/google`: Bricolage Grotesque (display) and Geist (text,
  already loaded).
- Hero and listing images via `next/image`. The hero photo is uploaded to the
  CloudFront CDN; listing photos come from S3 via the API.
- Reduced motion: no opening sequence, no pinning, no Lenis. Every section shows
  its final state, and the listings stack vertically.
- Phones (below 820 px): sections stack, and pinning stays on for "It reads like
  a person." and the listings. Tune the scroll distances so they don't drag on a
  phone. Test on a real device.
- Script failure: content stays visible. Nothing is hidden by CSS waiting for
  JavaScript to reveal it.

## Decided by the user

- Purpose and audience: portfolio for frontend and product engineering roles,
  with real AI underneath.
- Scope: one AI feature (plain-language search); the landing page demos it.
- Demo data: replace the seed with realistic Los Angeles listings and real
  photos.
- Visual direction: Cinematic, and the full prototype as built.
- Claude runs on the Express server; GSAP + Lenis for landing motion.

## Calls I made (correct any of them)

- Model `claude-opus-5-5` at low effort (you accepted it for now; Claude Haiku
  5.5 stays an option if live chips feel slow).
- About 80 seeded LA listings across about 10 neighbourhoods, with Unsplash
  photos on your CDN (you approved the idea; the details are mine).
- Rate limits of 10 per minute and 100 per day per IP, and a 5-second timeout.
- The opening sequence plays once per session.
- Live parsing while typing (pauses of about 600 ms, one request in flight).
- The new filters (pets, highlights, radius) are visible in the search page's
  full filters panel.
- Radius values: walking 1 km, near 3 km, anywhere 15 km, and 1000 km when
  there's no location word (today's behaviour).

## Left to the builder

- Component breakdown and file names inside `landing/`.
- The exact system prompt wording, validated against 15 to 20 sample sentences
  (include vague, conflicting and non-English ones) before shipping.
- Rate-limit storage (in-memory is fine for a single instance).
- How the phrase highlighting maps onto the input (the prototype's mirror-layer
  technique is one way).

## Done when

- A typed sentence on `/` produces chips within about 2 s on a normal
  connection, and Search lands on `/search` with matching, editable filters.
- Every chip corresponds to a filter that actually narrows the results.
- The landing page matches the prototype at 1440 and 390 widths, has no console
  errors, holds 60 fps while scrolling on a mid-range laptop, and works with
  reduced motion and with JavaScript failing.
- The endpoint rejects bad input, rate-limits, and falls back cleanly when
  Claude is unavailable.
