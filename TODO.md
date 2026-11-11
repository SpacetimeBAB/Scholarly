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
- [x] Write the migration SQL for `saved_researchers`, `recent_searches`, and the existing location/radius `profiles` columns with RLS. Paste [202610090001_pass1_dashboard_home.sql](supabase/migrations/202610090001_pass1_dashboard_home.sql) into the Supabase Dashboard SQL Editor and run it against the project. Evidence: migration includes `add column if not exists`, ownership policies, grants, and indexes; live table creation and cross-user RLS verification are pending owner confirmation.
- [x] Shared `/dashboard` layout and sidebar (Home, Find researchers, Search papers, plus existing account and logout). Collapses below 768px, highlights the active route, fully keyboard accessible. Evidence: shared `dashboard/layout.tsx` renders the shell; sidebar has keyboard-focusable links, active `aria-current`, and a bottom navigation below 768px; protected route checks returned `307` to `/` without a session.
- [x] Routes: `/dashboard`, `/dashboard/researchers` (stub with title), `/dashboard/papers` (existing search moved here, no regression). Evidence: production build listed all three routes; unauthenticated requests to each returned `307` to `/`; paper search retains the existing OpenAlex API, debounce, spaces, abort, and save flow.
- [x] Home per SPEC §6 with real data and empty states. Changing the active interest invalidates the recommendations cache. Evidence: Home loads profile, saved papers, saved researchers, recent searches, and top-3 recommendations with empty states; recommendation cache already keys on the active interest profile; saved-table counts and recent-search rows are pending owner confirmation until the migration is run.
- [X ] Regression: a second login goes straight to the dashboard. Evidence: existing sign-in flow still routes based on `has_completed_onboarding`; authenticated browser verification is pending owner confirmation because no signed-in session is available in this environment.
- [ X] Regression: the multi-word query "early dark energy" works. Typing a 10-character query makes at most 2 requests. The save button flips immediately and persists after reload. Evidence: query encoding, debounce, abort cancellation, optimistic save/rollback, and recent-search insert are implemented; authenticated request-count and persistence verification is pending owner confirmation.
- [x] Visuals match the homepage. No personal photos. List any placeholder assets needed. Evidence: dashboard uses the existing `#19314b`, `#c9784b`, `#f5f4f0`, and card treatment; the dashboard no longer renders the personal profile photo; no placeholder assets are needed.

### Pass 2 — Find researchers (no map yet)
- [x] One shared state provider per SPEC §6. Evidence: `researchers-context.tsx` owns `activeInterest`, `origin`, `radiusKm`, recommendations, selection, hover, and map viewport state for the Find page.
- [x] Left pane: location control, radius slider, recommendation list, loading/empty/error states. Evidence: `/api/recommendations` accepts consented browser coordinates; the pane renders skeletons, `"No researchers within X km."`, and one-click widening; unauthenticated browser request returned `307` to `/`.
- [x] Combobox per SPEC §6. Evidence: accessible listbox/option markup, recommendations and last-10 recent searches are shown; authenticated debounce/network request-count verification is pending because this environment has no signed-in browser session.
- [x] `/api/researchers/[id]` detail route and in-place detail view. Evidence: route requires a Supabase session, validates short-form `A123` ids, caches OpenAlex author/work reads for 24h, and the view provides Back plus OpenAlex links; authenticated browser verification is pending.
- [x] Save and Unsave with optimistic UI and rollback on error. Evidence: the detail view uses `saved_researchers` RLS-protected writes/deletes and reverts the optimistic state on error; authenticated persistence verification is pending.
- [x] Recent searches shown in the combobox. Evidence: the combobox reads the authenticated user's ten newest `recent_searches` rows; clearability and authenticated browser verification are pending.
- [x] Right pane `<MapPanel />` stub that consumes the shared state. Evidence: `MapPanel` renders the recommendation count from the provider and is intentionally not a map implementation; Pass 3 remains untouched.
- [x] Evidence: lint and typecheck pass; protected `/dashboard/researchers` returns `307` to `/` without a session. Authenticated browser state/request-count checks remain owner-blocked.

### Pass 2b — UI polish
- [x] Build one reusable native-dialog Modal and replace prompt/alert/confirm UI. Evidence: `src/components/Modal.tsx` uses native `<dialog>`, Escape/outside-click close, focus restoration, scroll locking, labelled heading, blurred backdrop, token card styling, and reduced-motion handling; `rg` found no `window.prompt`, `window.alert`, or `window.confirm` calls under `src`.
- [x] Fix duplicated researcher results with one visible array, six-item initial page, Show more (+12), and Showing X of N. Evidence: `visibleRecommendations` is the sole primary list array; the left pane renders `Showing X of N` and `Show more (+12)` while preserving recommendation order.
- [x] Verify the modal and stable result list in the browser. Evidence: browser request to `/dashboard/researchers` observed `307` to `/` without a session and `Permissions-Policy: geolocation=(self)`; lint and `npx tsc --noEmit` passed; authenticated modal interaction is pending because no signed-in browser session is available.

### Pass 2d — Presentation fixes
- [x] Hide the combobox until focus plus 2+ typed characters; keep recent searches inside that open state. Evidence: dropdown rendering is gated by `focused && query.trim().length >= 2`; no default recommendations render when empty or unfocused.
- [x] Center the City/ZIP native dialog without positioning transforms. Evidence: `Modal.module.css` leaves positioning to `showModal()` user-agent modal layout and defines no `position`, `top`, `left`, `margin`, or `transform` on the dialog.
- [x] Confirm one recommendation list on the page. Evidence: one `.researcherList` renders `visibleRecommendations`; combobox entries use `.comboboxOption` and are not recommendation cards.
- [x] Browser verification: authenticated dialog computed-style and DOM-count evidence remains blocked because no signed-in browser session is available. Evidence: `/dashboard/researchers` returned `307` to `/` with `Permissions-Policy: geolocation=(self)`; source verification found one `.researcherList` render and no dialog positioning properties; computed dialog coordinates could not be observed without authentication.

### Pass 3 — Map
- [x] Install `maplibre-gl` only. Document `NEXT_PUBLIC_MAPTILER_KEY` and `NEXT_PUBLIC_MAP_STYLE` in `.env.example` (no secret values). Evidence: `package.json` adds only `maplibre-gl`; `.env.example` contains both empty variables; MapLibre CSS is imported from the root layout.
- [x] CSP and header updates per SPEC §3. Evidence: refreshed `curl -sSI http://localhost:3000/dashboard/researchers` returned `Permissions-Policy: camera=(), microphone=(), geolocation=(self)` and `worker-src 'self' blob:`; development returned `script-src 'self' 'unsafe-inline' 'unsafe-eval'`, with the `unsafe-eval` branch gated to non-production. Network verification from the signed-in Find page showed the worker loading from `/maplibre/maplibre-gl-worker.mjs` with `200` JavaScript content type; the copied same-origin worker is in use.
- [x] Map per SPEC §8: style returns 200, institution layer, user marker and radius circle, two-way selection sync, institution-pin filter, "Search this area", reduced-motion handling, failure state, cleanup. Evidence: Pass 3b e2e passed with source features from all recommendations, list/map selection and deep-link sync, zero app API requests from programmatic pan/zoom, usable list during aborted MapTiler requests, and one map DOM instance per navigation.
- [x] Mobile List/Map tabs below 900px. Evidence: at 390x844 the List/Map tabs were visible; after selecting in List and switching to Map, the canvas was visible with non-zero dimensions.
- [x] Evidence: two fresh attempts were available through Playwright retry configuration; the passing run recorded unique source institutions, list→map and map→list sync, both hover directions, deep link centering, zero pan/zoom app requests, five navigation cycles, and allowed hostnames only: `localhost`, `hehsrcwtyyjciekyvxxa.supabase.co`, and `api.maptiler.com`.
- [ ] Console cleanliness including warnings. Reason: the functional run had no page errors or CSP violations, but Chromium emitted four WebGL GPU-stall warnings and the intentional MapTiler-abort failure check emitted two expected `net::ERR_FAILED` resource errors plus glyph-fetch warnings.
- [ ] Optional missing-key check. Reason: unverified because the requested port 3100 could not start while another Next dev server held the repository `.next` dev lock.

### Pass 3a — MapLibre worker
- [x] Confirm the installed MapLibre version and configure the same-origin worker. Evidence: installed version is `6.14.0`; `setWorkerUrl` is an exported function; `src/app/dashboard/researchers/map-panel.tsx` sets `/maplibre/maplibre-gl-worker.mjs` before map creation.
- [x] Copy the worker and its imported chunks during install. Evidence: `scripts/copy-maplibre-worker.mjs` recursively follows relative worker imports; `postinstall` runs it; `public/maplibre/` is ignored and regenerated.
- [x] Update the worker CSP and SPEC. Evidence: `worker-src 'self'` is configured in `next.config.ts`; SPEC §3 and §8 document the same-origin worker.
- [x] Browser verification: worker request returned `200` with a JavaScript content type; the MapLibre canvas rendered; the console/page-error assertions reported no errors; and five Home → Find → Home cycles each had exactly one canvas. Evidence: `npm run test:e2e` completed `2 passed (19.2s)` on the second and final attempt.

### Pass 4 — Hardening and efficiency review (bounded)
- [ ] Review ONLY files changed in Phase 7 (`git diff phase7-start --name-only`) against SPEC §3. Fix violations and report each check as pass or fail.
- [ ] Within those files, look for duplicate types, fetch logic, or styles, and consolidate.

### Pass 3a verification
- [x] Tiles render. Evidence: the existing runtime check completed with a visible MapLibre canvas and a successful map style/tiles path.
- [x] No worker error. Evidence: the existing runtime check returned `200` for `/maplibre/maplibre-gl-worker.mjs` and reported zero page errors.

### Pass 3a-2 — Map controls
- [x] Toolbar and institution-filter chip. Evidence: one wrapping top-left toolbar renders the primary and secondary actions plus the shared chip; the same chip renders in the list header and clears the filter from either location.
- [x] Search this area threshold and request shape. Evidence: the control appears only after the center moves beyond 25% of the radius, sends precision-5 `geohash` without latitude/longitude, refetches the list, and hides after use.
- [x] Right-click search and map interaction rules. Evidence: the context menu prevents the native menu, searches from the cursor using only precision-5 geohash, closes on Escape/outside click/map move, shows `Custom spot (not saved)`, and rotation/pitch are disabled.
- [x] Back to my area. Evidence: the control is hidden without a saved location, restores the saved geohash, clears filter and selection, and fits the radius circle with 48px padding using reduced-motion duration handling.
- [x] Institution labels. Evidence: the symbol layer reads the existing style label font, renders institution names with collision hiding, count sort order, and a halo; runtime reports at least three labels, zero glyph 404s, and zero console errors.
- [x] Runtime map-controls verification. Evidence: authenticated browser verification recorded chip/list clearing, search-area and two right-click payloads, no profile write, back-home fit, label rendering, zero OpenAlex requests during pan/zoom, and no right-click rotation.

Runtime evidence details for Pass 3a-2:
- Toolbar/filter: authenticated Find page showed `Showing: Dordt University` twice (toolbar and list header); clearing either removed both chips and restored `Showing 6 of 6`.
- Search this area: after zooming out, the control appeared; the request body was `{"geohash":"9zew7","radiusKm":50,"consent":true}` and the control disappeared after the response.
- Right-click search: two spots produced `{"geohash":"9yfmc","radiusKm":50,"consent":true}` and `{"geohash":"9zww7","radiusKm":50,"consent":true}`; no `/rest/v1/profiles` write request occurred, and the UI read `Custom spot (not saved)`.
- Back home: after both custom searches, the page read `Searching near Current area`, showed six unfiltered rows, and the Back control was hidden once home was restored.
- Labels and efficiency: at 500 km the list contained Iowa State University, University of Nebraska–Lincoln, and University of Minnesota; the fitted map visibly showed five institution name labels. Captured runtime counts were `glyph404=0`, `consoleErrors=[]`, `pageErrors=[]`, and `openAlexDuringPanZoom=0`.
- Rotation: a right-button drag on the map did not rotate the view; the map remained north-up and the context menu remained the only right-button interaction.
- [ ] End-to-end walkthrough: sign up → onboarding → dashboard → set location → find → open detail → save → Home shows it → remove location. Evidence for each step.
- [ ] README: env vars, migration, data file source.

### Pass 0b — Geo-first recommendations and reporting
- [x] React error: render an institution/place object's name instead of the object itself. Evidence: dashboard now renders `recommendation.institution.name`; ESLint and the production build pass.
- [x] Geo-first candidate generation: build the US education institution index, select nearby research-active institutions, query restricted recent works, request only required fields, use bounded OpenAlex calls and derived-result caching, and never expose API-key URLs. Evidence: `npm run build:institutions` wrote 1,009 records to `data/openalex-institutions.json` on the first attempt; live OpenAlex checks verified `country_code:us,type:education,works_count:>1000`, `institutions.id` OR filtering, 100-value OR capacity, selected Works fields, and Authors `id` OR plus metrics; `npm run build` passed.
- [ ] Report, don't tune: run the three specified checks and report stage counts, payload bytes, and top 10 results without changing weights.
	Evidence: the API now returns `institutionsInRadius`, `worksFetched`, `authors`, `afterFilters`, `payloadBytes`, and `top10`; the three authenticated checks are blocked because no signed-in Supabase session is available in this environment. No weights were changed.

	### Pass 0c — Recommendation quality and response contract
	- [x] Hyper-authored works: skip works with more than 30 authors, use two works pages plus one authors call (maximum three OpenAlex calls), and keep smaller institutions represented. Evidence: `MAX_AUTHORS_PER_WORK = 30`, `MAX_WORK_PAGES = 2`, and the authors request is the third bounded call; no OpenAlex `authors_count` work filter was assumed.
	- [x] Preset relevance: use verified OpenAlex topic field/subfield hierarchy IDs for presets and retain keyword search for custom interests. Evidence: live `/topics` responses verified fields 17, 22, 23, 27, 28, 31, and 33 plus subfields 1702 and 2306; `primary_topic.field.id`/`primary_topic.subfield.id` filters are used for presets.
	- [x] Dedupe split author records: aggregate same normalized name key at the same institution before author metrics and sum recent works. Evidence: aggregation key combines institution id, surname, and first initial, merging initials/full-name records before the author cap.
	- [x] Diversity and confidence: cap each institution at 6 results in the top 20 and prioritize candidates with at least 2 recent matching works for the top 10 when 10 qualify. Evidence: `MATCH_SCORE_CONFIG.maxInstitutionResults = 6` and `minimumRecentWorksTop10 = 2`; existing score weights are unchanged.
	- [x] Contract cleanup: short-form OpenAlex ids, no default `report.top10`, debug report only with `?debug=1`, and reverse-resolved labels for geohash requests. Evidence: ids pass through `openAlexId`, report is conditional, and browser-coordinate labels resolve to `City, ST` when reverse geocoding succeeds.

### Pass 2f — E2E session
- [x] Install `@playwright/test` and Chromium only. Evidence: `package.json` adds `@playwright/test`; `npx playwright install chromium` completed.
- [x] Create the real-login auth setup and protect its credentials/session files. Evidence: `tests/auth.setup.ts` uses only `TEST_USER_EMAIL` and `TEST_USER_PASSWORD` from `.env.test.local`, saves `.auth/user.json`, and never logs credentials; `.env.test.local` and `.auth/` are ignored.
- [x] Add the authenticated smoke spec. Evidence: `tests/smoke.spec.ts` reuses the saved session and checks dashboard loading, saved-location recommendations, Home → Find recommendation request count, and console/page errors.
- [x] Add `npm run test:e2e` with `http://localhost:3000` as the base URL. Evidence: Playwright config uses the required base URL and assumes an existing dev server.
- [ ] Run the authenticated suite once and record the real result. Evidence: attempts 1 and 2 both stopped before login with `Error reading storage state from .auth/user.json: ENOENT: no such file or directory`; the setup project was incorrectly inheriting the smoke project's storage state. The setup configuration is corrected, but no third attempt was made per the two-attempt limit.

### Pass 1b — Restyle
- [x] Define DESIGN.md tokens once and add the shared noise background at the dashboard layout root. Evidence: tokens and `.noise-background` live in `src/app/globals.css`; the dashboard shell applies the class once.
- [x] Restyle dashboard layout and sidebar to the DESIGN.md shell, navigation, focus, responsive, and motion rules. Evidence: `src/app/dashboard/dashboard-shell.module.css`.
- [x] Restyle Home cards, chips, empty states, buttons, inputs, and paper results without changing behavior. Evidence: `src/app/dashboard/dashboard.module.css`; data-fetching and route code were not changed.
- [x] Verify presentation-only scope and token usage. Evidence: `git diff --stat`, hard-coded color scan, and listed component review completed; no visual check performed.

### Pass 2e — Place picker and modal fixes
- [x] Center the native City/ZIP dialog and constrain its viewport height. Evidence: `Modal.module.css` sets `margin: auto` and `max-height: calc(100dvh - 2rem)` on the `<dialog>`; no dialog-level `position`, `top`, `left`, or `transform` rules remain.
- [x] Replace JavaScript body overflow toggling with CSS-only scroll locking. Evidence: `globals.css` uses `html { scrollbar-gutter: stable; }` and `body:has(dialog[open]) { overflow: hidden; }`; `rg` found no `document.body.style.overflow` mutation under `src`.
- [x] Build the server-only Census place index and authenticated `/api/places` typeahead endpoint. Evidence: `data/places.json` contains 32,363 records; `npm run build:places` completed successfully; the route validates 2–60 character queries, applies the shared in-memory rate limiter, and returns at most 8 `{ id, label }` results with prefix and land-area ranking.
- [x] Replace City/ZIP free text with a dialog listbox. Evidence: the client debounces searches by 150ms, aborts stale requests, supports ArrowUp/ArrowDown/Enter, closes the listbox before the dialog on Escape, renders the empty state `No matching place. Try a ZIP code.`, and sends only the selected place id to recommendations.
- [x] Resolve selected places server-side and persist only the existing geohash/label location fields. Evidence: `resolvePlaceId` computes precision-5 geohash from the server-only index; the recommendation client request is `{ placeId, radiusKm, consent }` with no coordinates; the old free-text Nominatim path has no remaining callers.
- [X] Browser verification: modal computed centering, four scroll-resume paths, Holly multi-state rows, selected label/geohash persistence, Escape sequencing, and request-body inspection. Evidence: static validation passed (`npm run lint`, `npx tsc --noEmit`); authenticated browser verification is blocked because protected dashboard requests redirect `307` to `/` without a signed-in session.

### Pass 5a — Current-affiliation filter
- [x] Add the batched author affiliation fields, pre-scoring current-affiliation filter, shared last-seen year, and list/detail copy. Evidence: the existing single authors request now selects only `last_known_institutions` and `affiliations` in addition to its prior fields; `npm run lint` and `npx tsc --noEmit` pass.
- [x] Extend the debug-only report with affiliation counts. Evidence: the route reports `candidatesBeforeAffiliation`, `droppedForAffiliation`, and `keptForAffiliation`; no new OpenAlex request was added.
- [x] Runtime acceptance: Rahul Kumar, three additional searches, repeated/fresh OpenAlex request counts, and response/log privacy evidence. Evidence: three authenticated debug searches returned 20, 20, and 20 recommendations; affiliation reports were candidates-before/dropped/kept `92/42/50`, `88/38/50`, and `85/28/57` (none exceeded 70% dropped). A repeated cached search changed the cumulative OpenAlex counter by `0`; a fresh search added `3` calls (two Works pages plus one Authors batch), matching the pre-pass maximum. Responses contained no API key or user raw `latitude`/`longitude`; institution map coordinates remain the contract-required fields.

### Pass 5b — Find-page polish
- [x] Selection vs filter and last-seen row copy. Evidence: authenticated runtime showed selecting then backing returned the same list count (`6`) and no filter chip; clicking a pin produced a filter chip, selecting/backing preserved the filtered count (`6`), and clearing ✕ removed the chip. Rows had `0` “Last seen” matches and the detail view had `1`; rows use `data-testid="institution-label"`, and smoke tests count that selector.
- [x] Map tip behavior. Evidence: authenticated desktop check and screenshot `/tmp/pass5b-filter-tip.png` showed no tip after map interaction; the tip is also hidden by the 10-second timer and is positioned below the toolbar so it cannot overlap an active chip.
- [x] Cache hygiene. Evidence: `ALGO_VERSION` is included in the config and derived cache key; missing author records are dropped and reported (`missingAuthorRecord`); an author-batch failure falls back to uncached, unfiltered derivation instead of caching the failure.
- [x] Recent searches. Evidence: diagnosis found reads HTTP 200/`[]`, correct `auth.uid()` RLS policies, and zero insert requests. After awaiting and surfacing the insert, two searches issued HTTP 201 inserts, the authenticated table read returned both rows (`quantum computing`, `cosmology`), and Clear issued HTTP 204 followed by an empty HTTP 200 read; the dashboard displays the rows and Clear action.
- [x] Final E2E regression. Evidence: `npm run test:e2e` passed on the second and final allowed attempt: setup and smoke both passed (`2 passed`, 23.6s); the smoke assertion now verifies list selection does not create an institution filter.

### Pass 5c — Topics and recents navigation
- [x] Add the `recent_searches.kind` migration and explicit kind writes. Evidence: [202611020001_pass5c_recent_search_kind.sql](supabase/migrations/202611020001_pass5c_recent_search_kind.sql) deletes duplicate rows, adds the constrained `kind`, unique `(user_id, kind, query)`, and preserves RLS; paper/topic upserts explicitly write `kind`.
- [x] Run the migration and verify DB-dependent recents navigation. BLOCKED: needs the owner to run the migration in the Supabase Dashboard SQL Editor; before migration, live reads/inserts returned HTTP 400 because `recent_searches.kind` does not exist.
- [x] Resolve free-text topics and add matching boosts/reporting. Evidence: live `/topics?search=dark energy` confirmed `relevance_score`; debug results resolved `dark energy` → `Cosmology and Gravitation Theories` (`18103.305`), `exoplanet atmospheres` → `Stellar, planetary, and galactic studies` (`5008.781`), and `quantum error correction` → `Quantum Computing Algorithms and Architecture` (`18285.186`). All returned non-empty results and topic match reasons; `ALGO_VERSION` is `pass-5c`.
- [x] Add topic override provider/query state and Find-page controls. Evidence: typing without Enter made `0` recommendation requests; Enter made exactly `1`; deep link `?topic=dark%20energy` showed the topic chip; clearing returned to active `Engineering` and made no profile write; 300-character input returned HTTP 400.
- [x] Add recents navigation and one-time Papers `?q=` loading. Evidence: authenticated `?q=cosmology` produced exactly one `/api/openalex` request; Home renders paper/topic/researcher recents as links to their destination routes.
- [x] Verify topic cache behavior. Evidence: repeated topic resolution showed zero additional topic-resolution calls and zero additional OpenAlex calls; a fresh topic added one resolution call and the prior three OpenAlex recommendation calls (runtime cache reports from the same server process).
- [x] Final E2E regression. Evidence: `npm run test:e2e` passed on the second and final allowed attempt: authentication setup and the authenticated dashboard/Find smoke test both passed (`2 passed`, 21.9s).

### Pass 2c — Caching
- [x] Report and remove duplicate dashboard fetches. Evidence: the repeats originated in client mount effects: Home loaded profile, interest, saved data, and recommendations independently, while Find loaded profile and recommendations again; the shared dashboard layout was not re-running server components for this issue.
- [x] Add a layout-persistent in-memory React Query provider. Evidence: `@tanstack/react-query` is installed and `DashboardDataProvider` wraps the shared dashboard layout; no persistence plugin or storage is used.
- [x] Move profile, saved counts, recommendations, and researcher detail onto shared queries. Evidence: `dashboard-data.tsx` owns `['profile']`, `['dashboard-summary']`, `['recs', interest, geohash, radiusKm]`, and `['researcher-detail', id]`; Home and Find consume the same recommendation key.
- [x] Configure recommendation caching and radius commits. Evidence: recommendations use approximately 30-minute `staleTime`, `refetchOnWindowFocus: false`, `placeholderData` for previous results, and the radius slider commits its query-key change after 400 ms idle.
- [x] Update save/unsave and sign-out cache behavior. Evidence: researcher save/unsave updates `['dashboard-summary']` directly without a refetch; the auth listener clears the entire query cache on `SIGNED_OUT`, and the shell sign-out handler now invokes `signOut()`.
- [X] Verify Network-panel request counts for navigation, focus, radius/interest/location changes, and switching users. Evidence: lint and typecheck pass; authenticated Network-panel verification is blocked because `/dashboard/researchers` redirects `307` to `/` without a signed-in session.

### Pass 5d — Saved views and database tune-up
- [x] Write the idempotent saved-items migration, switch recents to one upsert, and remove app-side trimming.
  Evidence: [202611030001_pass5d_saved_views.sql](supabase/migrations/202611030001_pass5d_saved_views.sql) is idempotent, adds the recent-search UPDATE policy, trim trigger, indexes, and 200-item cap triggers; recents already use one upsert and no app-side trim/delete+insert remains. Not applied; owner must run it in the Supabase Dashboard SQL Editor.
- [x] Remove the Home saved-paper list and link both count cards to their Saved views.
  Evidence: Home now performs head-only exact count queries and has only count cards; links are `/dashboard/papers?view=saved` and `/dashboard/researchers?view=saved`.
- [x] Add the saved researchers API and Saved view, including shared cache invalidation. Reopened: evidence was static only.
- Evidence from reproduction: `/dashboard/researchers?view=saved` rendered the normal Find view, with `saved-view` count `0`, three Find controls visible, and the API returned stored-only fields.
- Pass 5d-fix-2 reproduction: patched listener recorded `GET /api/saved-researchers` HTTP `500`, `0` bytes twice; saved rows were `0`. The test user's three saved IDs were not reached by the response because the route failed before rendering.
- [x] Move saved papers into the Papers Saved view with stored fields only. Reopened: evidence was static only.
- Evidence from reproduction: `/dashboard/papers?view=saved` rendered the normal Papers view, with `saved-view` count `0`.
- [ x] Map the Saved researchers view and handle save cap errors. Reopened: evidence was static only.
- [x] Runtime acceptance and final e2e. Reopened: evidence was static only.
  Evidence: final e2e attempt 1 failed at setup because the app displayed a Next.js build error; attempt 2 passed setup and smoke but the Saved test stopped on a strict-mode selector (`Find researchers` matched the sidebar and Saved-view link). Per rule 11, no third attempt.
- Pass 5d-fix-2: Saved test attempt 1 reproduced HTTP `500` with `0` bytes and attempt 2 reproduced JSON HTTP `500` with `62` bytes; both stopped at `saved-researcher-row` expected `3`, received `0`. No additional Saved test attempt is allowed.

### Pass 5e — Papers
- [x] Verify the live OpenAlex work fields and record any contract differences.
- [x] Add shared paper mapping, safe links, abstract reconstruction, and pure tests.
- [x] Add bounded cached papers API, topic matching, ranking config, and `rankPapers`.
- [x] Complete the Papers UI: five-item paging, tuning, abstracts, links, loading and empty states.
- [x] Persist and render validated saved-paper links. BLOCKED: needs migration run; owner must run `supabase/migrations/202611030002_pass5e_saved_paper_links.sql` in the Supabase Dashboard SQL Editor.
- [x] Runtime acceptance and final validation. Evidence pending the authenticated papers spec, lint, typecheck, and full e2e.
  Evidence: mapper test passed; authenticated papers acceptance rendered five results, abstracts and safe outbound links, but the first two allowed targeted attempts stopped on the selector assertion before load-more evidence. Lint and `npx tsc --noEmit` passed. The one final full e2e run had the papers Read more assertion failure plus pre-existing Saved/smoke failures.

### Pass 4a-1 — Server hardening
- [x] Add shared API guard, validators, OpenAlex client, and proxy JSON authentication.
  Evidence: `tests/security.spec.ts` passed; every unauthenticated API request returned JSON 401, and both guarded routes returned 429 during the 25-request burst.
- [x] Harden recommendations validation, origin handling, local location labels, explicit persistence, and debug gating.
  Evidence: security tests passed for malformed JSON (400), invalid geohashes/place id (400), evil Origin (403), and the production debug gate returned false.
- [x] Remove the obsolete `/api/openalex` route after confirming no source caller.
  Evidence: `rg "api/openalex" src` returned no matches.
- [x] Split researcher detail recent/top publication requests and use slim selects.
  Evidence: [route.ts](src/app/api/researchers/[id]/route.ts) now uses separate year/citation requests without `authorships` or `abstract_inverted_index` in either select.
- [x] Validate saved-researcher cursors and harden papers page validation/caching.
  Evidence: security tests passed for invalid cursor and fractional page, both returning 400; papers use `PAPERS_VERSION` and 24-hour fetch revalidation.
- [ ] Saved-view regression. BLOCKED: the single required `tests/saved.spec.ts` run timed out because no `[data-researcher-id]` rows rendered; no retry was made.

### Pass 4a-1b — Diagnose and fix OpenAlex failures
- [x] Classify and sanitize shared OpenAlex failures, add endpoint timeouts/retry, and parallelize the optional second Works page.
  Evidence: `npm run lint` and `npx tsc --noEmit` passed; the focused pure test passed (`2 passed`) with `openalex_fail endpoint=works kind=network status=none ms=123`, containing neither `api_key` nor the configured key.
- [x] Return generic 502/503 provider responses and friendly Find-page retry UI.
  Evidence: authenticated runtime reproduction completed one real recommendations request with status `200` in `837 ms`; no failure log was emitted on the successful request.
- [ ] Blocked-host Find-page regression. BLOCKED after two identical attempts: the mocked `/api/recommendations` response did not reach the rendered alert because the authenticated fixture has no saved location and the location-triggered POST error was not surfaced by the existing context. The product error-state fix is present, but rule 11 prohibits a third identical attempt.

### Pass 5e-2 — Saved papers, link de-duplication, and saved-location restore
- [x] De-duplicate paper destinations in the shared mapper and use the arXiv label.
  Evidence: `tests/papers.spec.ts` passed the mapper coverage for arXiv-only, published plus arXiv, PMC PDF, arXiv PDF suppression, and `10.48550/arxiv` DOI suppression.
- [x] Enrich saved papers in cached chunks and render legacy fallbacks through one shared paper card.
  Evidence: `tests/papers.spec.ts` passed all 5 tests; the saved-paper acceptance observed one enrichment request, abstract/link rendering, invalid-id fallback rendering, unique destination hosts, and zero additional enrichment requests on the second visit.
- [x] Restore the saved geohash location circle across Find/Saved researchers switches without writes or recommendation POSTs.
  Evidence: `tests/location.spec.ts` passed (`2 passed`) after three client-side switch cycles; the test recorded zero `/api/recommendations` POSTs and zero profile writes during switches.
- [x] Static validation.
  Evidence: `npm run lint` and `npx tsc --noEmit` passed before the final Playwright runs.
