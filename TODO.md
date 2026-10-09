# Scholarly TODO

- [x] Normalize OpenAlex institution webpage IDs to `https://api.openalex.org/institutions/{id}`.
- [x] Authenticate institution fallback requests with the same `OPENALEX_API_KEY` used for Works.
- [x] Runtime-verify New York at 500 km: geohash `dr5re`, 50 works, 130 unique institution references, 78 resolved candidates, 13 matches within 500 km.
- [x] Verify the dashboard response renders the `Nearby research` list when recommendations are returned.
- [ ] Phase 7b: add the MapLibre visualization after 7a runtime validation passes. Superseded by Passes 0-4; do not start yet.
Fix the URL construction issue: transform OpenAlex institution IDs from their webpage form (https://openalex.org/I...) to the correct API endpoint (https://api.openalex.org/institutions/I...) before the fallback request. Confirm this fallback uses the same authenticated API key as the main Works request. Re-run the New York/500km test end-to-end and confirm results actually render in the dashboard's "Nearby research" panel — not just that candidateCount is correct in logs. Update TODO.md to mark this implemented and verified.
## Phase 7 — Passes 0–4 (supersedes the old "Phase 7b" entry; mark that entry "superseded by Passes 0–4")
Rules: see SPEC.md §2. Mark `[x]` only with an evidence line underneath.

### Pass 0 — Location, ZIP, engine contract
- [X] Header: `Permissions-Policy: geolocation=(self)`. Evidence: the exact header line from `curl -I http://localhost:3000`.
- [X] Geolocation errors: show the consent sentence before calling the API. Distinct messages for error code 1 (blocked: how to re-enable), 2 (couldn't determine: use city or ZIP), 3 (timeout: retry). Only code 1 may say "declined" or "blocked". Evidence: simulate each code and quote the message shown.
- [X] ZIP handling: input matching `^\d{5}(-\d{4})?$` resolves through a server-only table built from the US Census ZCTA Gazetteer (public domain; compact file in the repo, never in the client bundle). Everything else goes to the city geocoder. Echo the resolved place label in the UI. Evidence: 10001 → NY, 94720 → CA, 33024 → FL, 00000 → friendly "ZIP not found", "Miami" → city path; log which path each used (dev only).
- [X] Persist location per SPEC §3 and §7 (geohash precision 5, label, consent timestamp) plus a "Remove my location" action. Evidence: row values after save and after removal; no raw coordinates or ZIP in the DB or logs.
- [X] Engine matches SPEC §5: hard filters, score config, matchReasons, shared types module. No rewrite beyond that.
- [iterating] Golden check: run recommendations for origin Miami FL, interest "Cosmology", 100 km, and for New York, 500 km. Report candidateCount and the top 10 for each (name, institution, distanceKm, matchReasons, score). Do not tune weights to flatter results; the owner reviews.

### Pass 1 — Dashboard shell and Home
- [ ] Write the migration SQL for `saved_researchers`, `recent_searches`, and any missing `profiles` columns (with RLS). Tell the owner exactly where to run it. Verifications that need the live tables stay "pending owner confirmation"; do everything else first.
- [ ] Shared `/dashboard` layout and sidebar (Home, Find researchers, Search papers, plus existing account and logout). Collapses below 768px, highlights the active route, fully keyboard accessible.
- [ ] Routes: `/dashboard`, `/dashboard/researchers` (stub with title), `/dashboard/papers` (existing search moved here, no regression).
- [ ] Home per SPEC §6 with real data and empty states. Changing the active interest invalidates the recommendations cache.
- [ ] Regression: a second login goes straight to the dashboard. Evidence: describe the two login flows.
- [ ] Regression: the multi-word query "early dark energy" works. Typing a 10-character query makes at most 2 requests. The save button flips immediately and persists after reload. Evidence: request counts.
- [ ] Visuals match the homepage. No personal photos. List any placeholder assets needed.

### Pass 2 — Find researchers (no map yet)
- [ ] One shared state provider per SPEC §6.
- [ ] Left pane: location control (reuse Pass 0 logic), radius slider, results from `getRecommendations`, loading/empty/error states. The empty state reads "No researchers within X km" with a one-click widen.
- [ ] Combobox per SPEC §6 (debounce 350 ms, AbortController, minimum 2 characters, keyboard navigation, aria). Evidence: typing 12 characters makes at most 2 server calls and cancelled requests are visible in the network panel.
- [ ] `/api/researchers/[id]` detail route (session required, validated id format, 24h cache) and the in-place detail view. Back restores list scroll position. `?researcher=` mirrors the selection.
- [ ] Save and Unsave with optimistic UI and rollback on error. Home counts update without a reload.
- [ ] Recent searches recorded (last 10), clearable, and shown in the combobox.
- [ ] Right pane `<MapPanel />` stub that consumes the shared state, so the layout is stable for Pass 3.
- [ ] Evidence: describe each UI state and the observed request counts.

### Pass 3 — Map
- [ ] Install `maplibre-gl` only. Document `NEXT_PUBLIC_MAPTILER_KEY` and `NEXT_PUBLIC_MAP_STYLE` in `.env.example` (no secret values).
- [ ] CSP and header updates per SPEC §3. Evidence: no CSP errors in the console on the Find page.
- [ ] Map per SPEC §8: style returns 200, institution layer, user marker and radius circle, two-way selection sync, institution-pin filter, "Search this area", reduced-motion handling, failure state, cleanup.
- [ ] Mobile List/Map tabs below 900px.
- [ ] Evidence: pin count equals the institutions in the list; click-sync works in both directions; the network panel shows only the app's own API and api.maptiler.com; console is clean; navigating away and back 5 times creates no duplicate maps.

### Pass 4 — Hardening and efficiency review (bounded)
- [ ] Review ONLY files changed in Phase 7 (`git diff phase7-start --name-only`) against SPEC §3. Fix violations and report each check as pass or fail.
- [ ] Within those files, look for duplicate types, fetch logic, or styles, and consolidate.
- [ ] End-to-end walkthrough: sign up → onboarding → dashboard → set location → find → open detail → save → Home shows it → remove location. Evidence for each step.
- [ ] README: env vars, migration, data file source.
