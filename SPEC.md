# Scholarly — Phase 7 Spec (location-aware researcher discovery)

Authoritative design contract for Passes 0–4. If code and this file disagree, follow this file and note the discrepancy in your summary.

## 1. Goal
One integrated product: a student sets an active research interest and a coarse location, discovers nearby researchers on a list and a map, opens full detail in place, saves them, and sees it all reflected on the dashboard home. Optimize for: integration (one shared state, one set of types, one cache), no redundancy, efficiency, and being friendly to high-school students (plain language, clear empty and error states, privacy that feels safe, not scary).

## 2. Working agreements (every pass)
1. **Start** by reading this file and TODO.md. Work only on the current pass's unchecked items, in order. Do not start the next pass. Also make sure to ALWAYS be creative, you got this.
2. **Don't stop to ask** about anything this spec decides. If a decision is missing, choose the simplest reversible option and record it under "Assumptions". If you are truly blocked on an item, finish every unblocked item first, then list the blocked ones at the end. Never end a session with unchecked items unmentioned.
3. **Verify at runtime.** lint/build/typecheck do not count as verification. Run each acceptance check and report observed values (counts, status codes, header lines, console errors). Mark an item `[x]` only with an evidence line under it.
4. **Credit efficiency.** Targeted edits only. Never regenerate whole files for small changes. Do not scan or audit the whole repo. Before adding any helper, component, or type, grep the relevant directories for an existing one and reuse or extend it. No new dependency unless this spec names it.
5. **Conventions.** Follow existing folder, naming, and styling conventions. Reuse existing design tokens and components. Do not introduce a new color, font, or component library. Match the look of the homepage.
6. **Images.** Never use the owner's personal photo. If an image is needed, render a clearly labeled placeholder and list at the end exactly what asset is needed (subject, dimensions, format).
7. **Quality.** Be creative where it serves students, but keep it maintainable and accessible: keyboard navigation, focus states, aria labels, `prefers-reduced-motion`, color contrast.
8. **Long-run decisions.** When two designs work, pick the one with fewer moving parts and one source of truth. Keep tunables in one config module. No speculative abstractions. Flag any decision with a long-term cost under "Assumptions".
9. **End of session.** Update TODO.md, then give a summary of at most ~250 words with these headings: Changed / Why / How it works / Verified (evidence) / Assumptions / Still open / Assets needed.
10. If you need to test something directly on the webpage use the login found in .env.test.local and everything should already be set up.
11. Stop rules. Maximum 4 attempts per failing check; then record the exact observed error under that item as BLOCKED and move on. Never re-run checks that already passed. Items that need the owner's browser or Supabase dashboard: do not try to self-verify; state what the owner should check. Don't start watch or loop processes or relaunch the dev server repeatedly. Never delete or rewrite TODO.md; tick boxes with a targeted edit only. If you notice yourself repeating similar steps without progress, stop and report.
12. "Blocked" is valid ONLY for things needing the owner's real browser or the Supabase dashboard. The authenticated Playwright context (setup project, .auth/user.json) is always available for runtime checks. Never tick [x] on code-reading evidence alone; evidence must be test output, a request/response observation, or a screenshot-backed assertion.
13. Don't load skills or fetch web docs unless a step requires it. For OpenAlex field names, use ONE live API response.
## 3. Security and privacy rules (non-negotiable)
- All OpenAlex calls are server-side only. The OpenAlex key never reaches the client. The only public env vars in this phase are `NEXT_PUBLIC_MAPTILER_KEY` (restricted by origin in the MapTiler dashboard) and optional `NEXT_PUBLIC_MAP_STYLE`.
- **Location:** ask consent first, with one plain sentence explaining why. Store only `location_geohash` (precision 5), `location_label` (e.g. "Miami, FL"), and `location_consent_at`. Never store or log raw coordinates or a raw ZIP. Provide a visible "Remove my location" action that nulls all three. "Search this area" (map center) is session-only and never persisted.
- **Every new table has RLS:** users read and write only their own rows. Verify by attempting a cross-user read.
- **API routes:** require a Supabase session wherever data is personal. Validate and sanitize all input (type, length, range: radius 5–500 km, limit ≤ 50, query ≤ 100 chars). Return minimal fields and generic error messages. Reuse the existing rate-limit helper from the earlier security work.
- **Headers:** `Permissions-Policy: geolocation=(self)`. The CSP must allow the map and nothing more: `connect-src`, `img-src`, and style/glyph/sprite loads from `https://api.maptiler.com`, plus `worker-src 'self' blob:` for the same-origin `/maplibre/` MapLibre worker and any blob worker fallback, and `img-src data: blob:`. `script-src 'unsafe-eval'` is development-only.
- Data comes from OpenAlex only. Never scrape faculty pages or expose emails or phone numbers. Label results as suggestions, not guaranteed opportunities.
- Keep map attribution visible (MapTiler and OpenStreetMap).

## 4. Data contracts (one shared module; single source of truth)
```ts
type Institution = { id: string; name: string; lat: number; lng: number; city?: string; region?: string; country?: string };

type ResearcherSummary = {
  id: string;               // OpenAlex author id, short form e.g. "A5023888391"
  name: string;
  institution: Institution; // current/last-known; drop candidates with no coordinates
  topics: string[];         // up to 5
  matchScore: number;       // 0..1
  matchReasons: string[];   // human-readable, e.g. "4 recent works on Cosmology"
  distanceKm: number | null;
  recentWorks: number;      // works in last 5 years matching the interest
};

type Publication = { id: string; title: string; year: number | null; venue?: string; citedBy: number; url?: string };

type ResearcherDetail = ResearcherSummary & {
  worksCount: number; citedByCount: number; hIndex: number | null;
  recentPublications: Publication[]; // 5 most recent
  topPublications: Publication[];    // 5 most cited
  links: { openalex: string; orcid?: string };
};
```
Map OpenAlex fields to these types in ONE server module. Verify real field names against a live response, not memory.

**Terminology:** the UI says "researchers", because OpenAlex cannot confirm professor titles. Keep that label in one constant so it can be changed in one place.

## 5. Matching rules (engine exists; extend, do not rewrite)
`getRecommendations({ interest, origin, radiusKm, limit })` returns `ResearcherSummary[]` sorted by `matchScore` descending.
- **Hard filters:** has institution coordinates; within radius; at least 1 matching work in the last 5 years; at least 5 total works (tunable constant).
- **Score** = 0.55·interest + 0.20·recency + 0.10·impact (log-scaled citations) + 0.15·proximity (1 − distance/radius). All weights live in one config object.
- Dedupe by author id. Every result carries `matchReasons`.
- Presets map to OpenAlex topics through one lookup table. Free-text interests use keyword search.
- Cache OpenAlex responses for 24h server-side and dedupe identical in-flight requests. The Home preview and the Find page share the same cached call.
- DESIGN.md is the style authority. Follow it exactly; if it doesn’t cover something, extend it using its tokens and note the addition
§5 addition (current affiliation): a researcher is a candidate for an institution only if OpenAlex's author record shows it as current: the institution is in the author's last_known_institutions AND, where dated affiliations exist, its most recent year >= currentYear - AFFILIATION_MAX_AGE_YEARS (config, default 2). Authors failing this are dropped BEFORE scoring, not down-ranked. ResearcherSummary gains `affiliationLastSeenYear: number | null`. UI copy never claims current employment: show "Last seen at <institution> · <year> (from publication records)". The author check is ONE batched OpenAlex call (up to 50 ids, select only needed fields), cached 24h like the rest; total OpenAlex calls per fresh recommendation fetch stay <= 4.
§5 addition (cache hygiene): the derived recommendation cache key includes ALGO_VERSION (one constant in the config object); bump it whenever matching or filtering logic changes. If the author batch succeeded, any candidate missing from its response is dropped (fail closed) and counted as missingAuthorRecord in the debug report. If the batch call fails, return unfiltered results but do not cache them.



## 6. Architecture
Routes (keep the existing auth and onboarding gate): `/dashboard` (Home), `/dashboard/researchers`, `/dashboard/papers`, under a shared dashboard layout with a persistent left sidebar (collapses to a bottom bar below 768px).
- **Home:** active interest chip (editable through the existing interest picker), saved papers count, saved researchers count, top-3 nearby preview linking into Find, recent searches. Real empty states.
- **Papers:** move the existing OpenAlex paper search here and keep the fixed behavior (debounce, spaces in queries, saved-state button).
- **Find researchers:** two panes. Left: location control (Use my location / city or ZIP), radius slider (5–500 km), search combobox, results list, and an in-place detail view with a Back button. Right: the map. Below 900px, List/Map tabs.
- **Shared client state in ONE provider:** `activeInterest, origin, radiusKm, recommendations, selectedResearcherId, hoveredResearcherId, mapViewport`. List and map read the same state, and selecting from either does the same thing. The URL mirrors the selection (`?researcher=A123`) without page navigation. Use a state library already in package.json, otherwise Context + useReducer.
- **Combobox:** shows recommendations and recent searches when focused or empty. Typing searches (debounce 350 ms, AbortController cancels stale requests, minimum 2 characters). Selecting an unlisted researcher adds a temporary result and moves the map to it.
- **Detail view (in place):** name, institution, research areas, metrics, recent and most-cited publications with links, Save/Unsave, link to OpenAlex. No new page.
§6 addition: City/ZIP entry uses a reusable native <dialog> Modal (blurred ::backdrop, Escape and outside-click close, focus returns to trigger, inline errors). No window.prompt/alert/confirm anywhere.
§6 addition: Results are ONE list: show 6, then an inline "Show more" (+12) inside the left pane. Never an overlay (it would hide the map). The map shows all pins.
§6 addition: Server-state caching uses @tanstack/react-query (named dependency #2 this phase; maplibre-gl is #1). Provider in the dashboard layout; memory-only; cleared on sign-out; refetchOnWindowFocus off.
§6 addition: The combobox never shows suggestions while empty. It appears only on typing (min 2 characters) and shows matching results and recent searches. Recommendations live only in the left-pane results list.
§6 addition: Place entry is a typeahead listbox over a local, server-only index built from the US Census Gazetteer Places file. Rows always show "City, ST". Never auto-select or auto-submit; the user must pick a row. The server resolves the chosen place id to coordinates itself and stores only geohash(5) + label. Modal scroll lock is CSS-only (body:has(dialog[open])).
§6 addition (selection vs filter): opening or closing a researcher's detail NEVER sets or leaves an institution filter. The filter is set only by clicking a map pin, and cleared only by the chip, Back to my area, or a new search. Selecting a researcher only highlights its pin (derived, not stored as a filter). Back from detail restores the list exactly as it was: same filter, same "show more" count, same scroll.
§6 addition (last seen): "Last seen at ..." appears ONLY in the detail view, never on list rows.


## 7. Database (inspect the existing schema first; extend, don't duplicate)
- `profiles`: add `location_geohash text`, `location_label text`, `location_consent_at timestamptz` if missing.
- `saved_researchers`: `user_id`, `researcher_id` (OpenAlex id), `name`, `institution_name`, `saved_at`; unique `(user_id, researcher_id)`; RLS.
- `recent_searches`: `user_id`, `query`, `created_at`; keep the last 10 per user; the user can clear them; RLS.
Ship SQL as a migration file and tell the owner exactly where to run it.

## 8. Map (Pass 3)
- `maplibre-gl` is the only new dependency this phase, loaded with `next/dynamic` and `ssr: false`. Style URL: `https://api.maptiler.com/maps/${style}/style.json?key=${key}`, default style `streets-v2`. Verify it returns 200; otherwise fall back and report.
- Copy `maplibre-gl`'s worker and its relative imports to `public/maplibre/` during `postinstall`; configure it with `setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')` before creating the map.
- One GeoJSON source of institutions. Features aggregate researchers by institution and show a count. Use layers, not DOM markers. Update with `setData`. Never recreate the map on state change, and call `map.remove()` on unmount.
- User marker plus radius circle (compute the polygon manually, no new dependency). Selected pin highlighted. `flyTo` on selection, with duration 0 under `prefers-reduced-motion`.
- Click a pin to filter the list to that institution. Click a list item to select it and fly to it. A "Search this area" button re-centers the search origin to the map center (session only).
- Failure states: missing key, or style or tile failure, shows a message in the panel while the list keeps working.
§8 addition (map controls): ONE toolbar at the map's top-left holds all map actions: "Search this area" (only visible after the map center has moved noticeably from the current origin), "Back to my area" (only visible when a saved location exists and the origin or view differs from home), and an institution-filter chip ("Showing: <name> ✕") when a pin filter is active. The same chip component also renders in the list header. Filter state lives in the shared provider (single source of truth).
§8 addition (right-click search): right-click on the map opens a small menu with "Search from here". It converts the clicked point to a precision-5 geohash on the client; the origin becomes that geohash's cell center. Session only, never persisted, never send or log raw coordinates. While the origin is session-only the location label reads "Custom spot (not saved)". Map rotation and pitch are disabled.
§8 addition (home): "Back to my area" resets origin to the saved location, clears the institution filter and selection, and calls fitBounds on the radius circle (padding 48px; duration 0 under prefers-reduced-motion).
§8 addition (labels): each institution pin shows its name as a text label (symbol layer, collision-hidden, larger counts win). Reuse the font stack already used by the style's own labels.
§8 addition (pins and testing): pin count = distinct institutions across ALL recommendations, not only the visible list rows. The user/search-area marker element has pointer-events:none. The only test hook is `window.__map`, set only when NODE_ENV !== 'production' and removed on unmount. When the Map tab (below 900px) becomes visible, call map.resize() and then apply the current selection/camera, since a hidden map cannot animate correctly.
§8 addition (tip): the right-click tip lives inside the toolbar's normal layout flow (it can never overlap the filter chip or any control). It disappears after 10 seconds or on the first map interaction (movestart, click, contextmenu), whichever comes first. In-memory only.
## 9. Out of scope this phase
Cold-email helper, researcher accounts, messaging, embeddings, native mobile app, custom map styling.

§5 addition (topic override): provider state `searchTopic: string | null` (session only; null = use activeInterest). Effective interest = searchTopic ?? activeInterest. The recs query key uses the effective interest. Changing the topic never writes to profiles. The Home preview always uses activeInterest. `?topic=<text>` on the Find page sets the override on load (sanitized: trimmed, 2-100 chars, plain text). A typed topic searches ONLY on Enter or submit, never per keystroke.
§5 addition (free-text expansion): a free-text (non-preset) topic is resolved to OpenAlex topics with ONE /topics?search= call (select only needed fields), keep the top result plus any others scoring at least 50% of its relevance (max 3; verify the live field name for the relevance score). Cache resolution 7 days keyed by the normalized text. The works query filters by those topic ids (OR) through the existing topic-hierarchy matching. If nothing resolves, fall back to today's keyword behavior. The typed phrase appearing in a work's title adds a boost inside the existing interest weight (one constant in the config object). Resolved topics are visible only in the debug-only report. OpenAlex calls per fresh fetch stay as before plus at most this one cached resolution call. Bump ALGO_VERSION.
§7 addition (recent_searches kind): add column `kind text not null default 'paper'` with a check in ('paper','topic','researcher') (use only the kinds actually written by existing code; set each existing call site's kind explicitly). Dedupe: unique (user_id, kind, query); re-searching upserts created_at; keep the last 10 per user. The migration must delete existing duplicates before adding the constraint. RLS unchanged and re-verified.
§6 addition (recents navigation): clicking a recent of kind 'paper' navigates to /dashboard/papers?q=<query> and runs that search once; kind 'topic' navigates to /dashboard/researchers?topic=<query>; kind 'researcher' keeps its current behavior. The Papers page reads ?q= on load and runs it exactly once (respecting debounce and AbortController).
§7 addition (database efficiency): existing RLS policies already use (select auth.uid()) and MUST NOT be recreated. The migration only: (1) adds an UPDATE policy on recent_searches (USING and WITH CHECK (select auth.uid()) = user_id) so one upsert (onConflict user_id,kind,query) replaces delete+insert; (2) drops the redundant SELECT policy "Users can view their own interests" (covered by the ALL policy); (3) adds list indexes only where none exists: recent_searches (user_id, created_at desc), saved_researchers (user_id, saved_at desc), saved_papers (user_id, saved_at desc) (use real column names and check existing migrations first); (4) an AFTER INSERT trigger on recent_searches keeping the newest 10 rows per user (security definer, set search_path = '', schema-qualified names, deleting only NEW.user_id's rows); (5) per-user caps of 200 on saved_researchers and saved_papers via BEFORE INSERT triggers that raise a distinct error the API maps to a friendly message. The cap trigger must NOT reject re-saving an item that already exists (check the unique key first). Home counts use count queries (head only), never fetched rows. List queries select only needed columns, use keyset pagination, and are never unbounded. The migration is idempotent, ships as a SQL file, is never applied by the agent, and comes with a short verification SQL snippet for the owner.
§3 addition (route guard): every API route starts with ONE shared guard in a single module: (1) requires a Supabase session (401 JSON), (2) rate-limits per user with the existing helper using per-route budgets (recommendations 20/min, papers 30/min, researchers/[id] 60/min, saved-researchers 30/min, places 60/min), (3) for POST/PUT/PATCH/DELETE, rejects an Origin header that is present and does not match the app origin (403). All errors are JSON with generic messages. Malformed JSON bodies return 400.
§3 addition (validators): one shared validators module: geohash ^[0-9bcdefghjkmnpqrstuvwxyz]{5}$; placeId <= 32 chars of [A-Za-z0-9_-]; researcher id ^A\d{1,15}$; topic 2-100 chars; radius integer clamped 5-500; page integer 1-4; saved-researchers cursor ^<ISO-8601 timestamp>\|A\d{1,15}$ validated BEFORE it is used in any query filter. Resolved topic ids must match ^T\d+$.
§3 addition (location privacy): the server never sends raw coordinates to a third party, and never puts them in a cache key or log. Incoming latitude/longitude are reduced immediately to a precision-5 geohash; the geohash cell center is the search origin. Labels come from the local Census places index (nearest place, server-only). Remove Nominatim entirely.
§3 addition (persist flag): /api/recommendations writes to profiles ONLY when body.persist === true and the geohash differs from the stored one; consent_at is set only when persisting. The client sends persist:true only from "Use my location" and the City/ZIP modal confirm. Search this area, right-click search, topic searches and radius changes never write.
§3 addition (debug): ?debug=1 is honored only when NODE_ENV !== 'production'.
§3 addition (OpenAlex client): ONE shared server module for all OpenAlex calls: attaches the key, AbortSignal.timeout(8000), maps 429/5xx/timeouts to a generic 502, counts calls for the debug report. recommendations, papers, researchers/[id] and saved-researchers all use it; remove the duplicate openAlexUrl helpers.
§3 addition (proxy): proxy.ts also matches /api/:path*; unauthenticated API requests get a 401 JSON (never a redirect).
§5 addition (researcher detail): recentPublications (publication_date:desc, per-page 5) and topPublications (cited_by_count:desc, per-page 5) are two parallel requests, each selecting only id,display_name,publication_year,locations,open_access,doi,cited_by_count (no authorships, no abstract_inverted_index), cached 24h.
§5 addition (papers): cache 24h with PAPERS_VERSION in the key (per the earlier spec); interestMatch uses primary_topic field/subfield ids through the existing topic helpers, never JSON.stringify keyword matching; page must be an integer; profile and active-interest are ONE joined query. Same for recommendations.
