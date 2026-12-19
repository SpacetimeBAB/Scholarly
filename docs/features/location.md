# location

**Status:** implemented in the working tree (`researchers-context.tsx`, `map-panel.tsx`, `src/lib/api/timing.ts`, `tests/location.spec.ts`, a `mobile-webkit` Playwright project). Not yet verified by a full test run or on the owner's phone. Merges the former `location-persistence` and `location-fixes` briefs.

**Goal:** (1) the saved location's marker, radius circle and label appear on every load of Find with no click or hover, even on a slow network; (2) "Use my location" works on phones, and when it can't, the user sees a clear message and a City/ZIP alternative; (3) we can see where each API request spends its time.

**Why:** after a hard reload or view switch the map showed nothing until the user pressed "Use my location". The server returns only geohash and label, while the marker and circle read lat/lng that only the browser geolocation path filled in. Separately, the circle appeared only after hovering a researcher (a map source/layer race), and on a phone the location button gave no visible reaction.

**Decisions**
- The saved location lives once in shared state from the `['profile']` query: `{ geohash, label }`. One derived `originCenter` is the geohash cell center, decoded client-side with the existing pure geohash function (same point the server uses). Marker, circle, `fitBounds` and "Back to my area" read only `originCenter`. No raw coordinates are stored or sent; "Use my location" reduces to a geohash first, so click and reload land in the identical spot.
- On mount with a saved location and no session origin, origin = saved location and the view fits the radius circle once. No geolocation call and no profile write on mount.
- Map data sync is idempotent and driven by a `mapReady` state set on the map `load` event, so the hover path is never what makes the circle appear.
- Geolocation: call `getCurrentPosition` synchronously in the click handler (no `await` before it) with `enableHighAccuracy: false`, `timeout: 15000`, `maximumAge: 600000`. Show "Finding you…" (aria-live, button disabled) within 300 ms; after 15 s offer City/ZIP. If `navigator.permissions.query` says denied, skip the call and show platform steps (iOS: Settings → Privacy & Security → Location Services → Safari Websites; Android: Chrome → Site settings → Location). Error code 1 → permission steps, 2 → City/ZIP, 3 → retry or City/ZIP. In-app browsers (FBAN, FBAV, Instagram, Line, MicroMessenger…) get "Open this page in Safari or Chrome to use your location, or enter your city or ZIP." Every failure message includes a one-tap City/ZIP button.
- Measurement only, no other optimizations: API routes return a `Server-Timing` header (auth, db, openalex, total; names and durations only). When total exceeds 1500 ms, log one line `slow_request route=<name> auth=<ms> db=<ms> openalex=<ms> total=<ms> cold=<true|false>` with no URLs, keys or ids.
- Tests are deterministic: `data-testid` selectors, no CSS-module class names, no dependence on live OpenAlex results; seed data through the test user's own Supabase session (`resetTestUser` first).

**Acceptance (`tests/location.spec.ts`, browser context with no geolocation permission, profile seeded with the Miami geohash)**
1. Hard load of `/dashboard/researchers`: within 10 s the marker and circle exist (check `window.__map` sources/layers; circle center within 5 km of the seeded cell center) and the label reads "Miami, FL". Also with the MapTiler `style.json` response delayed 4 s.
2. `page.reload()`, Home → Find, Find → Saved researchers → Find, and Papers → Find: same each time.
3. Across all of the above: no request body contains latitude/longitude, no writes to `profiles`, no geolocation prompt.
4. Right-click search elsewhere, then "Back to my area": returns to the seeded center and label. "Remove my location": circle and label disappear and stay gone after reload.
5. Mobile (390x844, touch): real `tap()` on "Use my location" succeeds and "Finding you…" appears within 300 ms; granted permission with an emulated position → circle and label; denied → permission steps plus City/ZIP button; stubbed error code 3 → timeout message; in-app user agent → open-in-browser message and no geolocation call. Run in Chromium and, if installable, WebKit (`npx playwright install webkit`).
6. `getCurrentPosition` is called with `navigator.userActivation.isActive` true and `enableHighAccuracy` false.
7. API responses from `/api/recommendations`, `/api/papers` and `/api/saved-researchers` include `Server-Timing`; a pure test covers the formatter and that the slow-request line never contains a URL, key or id.

**Open test repairs (skip any already fixed):** `csp.spec` asserts `'unsafe-inline'` only on `script-src`; `smoke.spec` compares `data-institution-count` with distinct institution ids from the recommendations response; `saved.spec` seeds saved rows directly instead of using live OpenAlex search; investigate why `papers.spec` counted 0 abstracts.

**Out of scope:** new features, CSP changes, the notes feature.

**Owner checks (Vercel deployment, on the phone):** tap Use my location in Safari/Chrome and confirm the prompt, circle and label; deny permission and confirm the message; open the link in an in-app browser and confirm its message; reload Find on desktop and phone and confirm the circle appears by itself.
