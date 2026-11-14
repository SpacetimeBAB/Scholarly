# Scholarly — Spec

Authoritative contract. If code and this file disagree, follow this file and say so in your report. Tests (`tests/*.spec.ts`) are the living spec for UI behavior: keep them green and extend them. This file keeps only what code and tests cannot tell you.

## 1. Product
Scholarly connects high-school students with real research. A student picks a research interest and a coarse location, sees nearby researchers on a list and a map ranked by match and distance, opens details in place, saves them, and searches papers tuned to their interest. Tagline: "Where students become scholars."
- Audience is teenagers: plain language, helpful empty and error states, privacy that feels safe, not scary.
- The UI says "researchers" (one constant), never "professors": OpenAlex cannot confirm titles. Results are suggestions, not guaranteed opportunities.
- Data comes from OpenAlex only. Never scrape faculty pages. Never show or store emails or phone numbers.

## 2. Stack and conventions
- Next.js App Router (TypeScript), Supabase (auth + Postgres + RLS), OpenAlex (server-side only), MapTiler + maplibre-gl 6 (worker copied to public/maplibre by postinstall), TanStack Query, Playwright. No new dependency unless a feature brief names it.
- DESIGN.md is the style authority: use its tokens, never hard-coded hex, no new fonts or component libraries. Teal #3CAEA3 is for fills only; use --teal-ink for text and focus rings.
- One source of truth. ONE shared module each for: API guard, validators, OpenAlex client, paper mapper, rankPapers, shared types, and one config module per area (matching, papers). Grep before adding any helper, component or type.
- Accessible by default: keyboard, focus states, aria labels, prefers-reduced-motion, contrast. Be creative where it helps students; keep it maintainable.
- No window.prompt/alert/confirm. Modals use the shared native <dialog> component.
- Never use the owner's personal photo; use a labeled placeholder and list the asset needed.
- Cached values must be plain JSON (never Map, Set or Date) when they pass through Next's data cache.

## 3. Workflow (every Luna session)
1. Read this file and the ONE feature brief named in the prompt (docs/features/<name>.md). Nothing else unless needed. Do not scan the repo, load skills or browse the web unless the brief says so.
2. Own the whole feature. You may edit any file in the brief's scope, and fix any bug that blocks the feature, in this same session. Do not ask questions: pick the simplest reversible option and record it under Assumptions.
3. Write ONE e2e spec for the feature (tests/<feature>.spec.ts) that asserts the brief's acceptance list. Run lint and `npx tsc --noEmit` first, then the spec. After a failure, read test-results/*/error-context.md and the server log, fix the cause, and rerun. You get up to 3 attempts at the same failing check; a new, different failure does not use up attempts. Never rerun an unchanged failing command. After 3 attempts, record the exact error, skip it, and finish the rest.
3b. Tests own their data. A spec seeds what it needs and cleans up after itself; it never depends on leftovers from another spec. Specs that need a known baseline call the shared resetTestUser() helper (it refuses to run unless TEST_USER_IS_DISPOSABLE=1). security.spec runs last through Playwright project dependencies.
4. Run the full suite (`npm run test:e2e`) once at the end ONLY if you touched shared code (provider, guard, proxy, mapper, config). Run security.spec.ts last, or 60+ seconds after other specs: its burst tests trip the per-user rate limit.
5. Reuse a dev server that already responds. You may (re)start it when code, config or a build changes require it, at most 3 times per session, and stop anything you started before you finish. Production-build checks use their own port. Never start watch or loop processes. If you notice yourself repeating similar steps without progress, stop and report.
6. Never print, log or commit secrets. Never run SQL against the live database: ship migrations as idempotent files, and list what the owner must run or check.
7. Tick TODO.md with a targeted edit only; never rewrite or delete it. Tick an item only when a test run or a request observation proves it.
8. Report in about 150 words: Done / Verified (test output) / Assumptions / Open / Owner must.

## 4. Security and privacy (non-negotiable)
- **OpenAlex** is server-side only, through ONE shared client: attaches the key, per-endpoint timeouts, classifies failures (timeout, rate_limited, unauthorized, upstream_5xx, network, bad_response), logs one sanitized line per failure that never contains a URL, query string or key. Public env vars are only: Supabase URL and anon key, NEXT_PUBLIC_MAPTILER_KEY, NEXT_PUBLIC_MAP_STYLE.
- **Location:** ask consent first, with one plain sentence. Store only location_geohash (precision 5), location_label, location_consent_at. Never store, log, cache or forward raw coordinates or a raw ZIP. The server reduces any incoming lat/lng to a geohash immediately and uses the cell center as the origin; labels come from the local Census places index (no third-party geocoder). Profiles are written only when the request has persist:true (from "Use my location" and the City/ZIP confirm). Search this area, right-click search, topic searches and radius changes never write. "Remove my location" nulls all three columns.
- **API routes:** every route starts with the shared guard: session required (401 JSON), per-user rate limit with per-route budgets (recommendations 20/min, papers 30/min, researchers/[id] 60/min, saved-researchers 30/min, places 60/min), Origin check on POST/PUT/PATCH/DELETE (403), malformed JSON (400), generic JSON errors only. The shared validators module owns: geohash ^[0-9bcdefghjkmnpqrstuvwxyz]{5}$; placeId <= 32 chars [A-Za-z0-9_-]; researcher id ^A\d{1,15}$; work id ^W\d{1,15}$; topic 2-100 chars; radius integer 5-500; page integer 1-4; saved-researchers cursor `<ISO timestamp>|A<digits>` validated before use in any filter. ?debug=1 works only when NODE_ENV !== 'production'.
- **proxy.ts:** protected pages redirect to /; /api/* returns 401 JSON, never a redirect. The security headers and CSP live here and in next.config (see docs/features/csp-headers.md).
- **Database:** every table has RLS, own rows only, policies written with (select auth.uid()). Never recreate an existing policy without reading it. Saved items are capped at 200 per user (trigger error code SC200, mapped to a friendly message). recent_searches keeps the newest 10 per user (trigger), unique (user_id, kind, query), written with one upsert. Migrations are idempotent files in supabase/migrations/.
- **Outbound links:** https only, target="_blank" rel="noopener noreferrer"; the arXiv button requires host exactly arxiv.org or www.arxiv.org.
- Keep map attribution visible (MapTiler and OpenStreetMap).

## 5. Data contracts (shared types module)
```ts
type Institution = { id: string; name: string; lat: number; lng: number; city?: string; region?: string; country?: string };
type PaperLinks = { publisher?: string; arxiv?: string; pdf?: string };
type ResearcherSummary = {
  id: string;                          // short OpenAlex author id, e.g. "A5023888391"
  name: string; institution: Institution; topics: string[];   // up to 5
  matchScore: number; matchReasons: string[]; distanceKm: number | null;
  recentWorks: number; affiliationLastSeenYear: number | null;
};
type Publication = { id: string; title: string; year: number | null; venue?: string; citedBy: number; url?: string; links?: PaperLinks };
type ResearcherDetail = ResearcherSummary & {
  worksCount: number; citedByCount: number; hIndex: number | null;
  recentPublications: Publication[]; topPublications: Publication[];   // 5 each: by date, by citations
  links: { openalex: string; orcid?: string };
};
type Paper = { id: string; title: string; year: number | null; venue?: string; citedBy: number;
  authors: { names: string[]; total: number }; abstract?: string;      // rebuilt server-side, markup stripped, max 1200 chars
  links: PaperLinks; interestMatch: 0 | 0.5 | 1; relevanceRank: number };
```
Map OpenAlex fields to these types in ONE server module. Verify field names against a live response, never memory.

## 6. Matching (engine exists; extend, do not rewrite)
- Candidates are geo-first: a server-only index of ~1,009 US education institutions (works_count > 1000); take those in the radius, keep up to 50 most research-active, query recent works restricted to them (max 2 pages of 100, skip works with more than 30 authors), then ONE batched authors call. Cache the derived result 24h with ALGO_VERSION in the key (bump it whenever matching or filtering changes), dedupe in-flight requests, never cache a degraded result.
- Hard filters: institution has coordinates; within radius; at least 1 matching work in the last 5 years; at least 5 total works; **current affiliation**: the matched institution is in the author's last_known_institutions AND, where dated affiliations exist, its latest year >= currentYear - 2. Failures are dropped before scoring; if the authors batch succeeded, candidates missing from it are dropped. If the batch fails, return unfiltered but uncached results.
- Score = 0.55 interest + 0.20 recency + 0.10 impact (log citations) + 0.15 proximity; all weights, caps and constants in one config object. Dedupe by author (same name key at an institution is merged). At most 6 results per institution in the top 20; prefer candidates with 2+ recent matching works in the top 10. Every result carries matchReasons. Do not tune weights to flatter results.
- Presets map to OpenAlex topic field/subfield ids through one lookup table. A typed free-text topic is resolved to up to 3 OpenAlex topics with ONE cached /topics?search= call (7 days), and a title containing the typed phrase gets a boost inside the interest weight.
- "Last seen at <institution> · <year>" appears only in the detail view and never claims current employment.

## 7. Papers
Pool of 25 per page (max 4 pages), cached 24h with PAPERS_VERSION in the key. The server returns the pool with interestMatch (1: primary topic or subfield matches the interest, 0.5: field only) and relevanceRank; the browser orders with the pure rankPapers (0.7 relevance + 0.3 interest, weights in config) so the "Tuned to <interest> · Turn off" toggle needs no request. The list shows 5, then "Show 5 more" reveals from the pool, and only when the pool is exhausted fetches the next page. Link buttons: one per destination (Publisher omitted when it resolves to arXiv; "arXiv" with a preprint tooltip; Free PDF omitted when hosted on arXiv). Saved papers are enriched live through /api/saved-papers/enrich (one batched call, cached) with stored fields as fallback.

## 8. Behaviors that must not regress
- Routes: /dashboard (Home), /dashboard/researchers, /dashboard/papers; Find and Papers each have `Find | Saved` via ?view=saved; Home shows counts only, linking to them. URL params: ?researcher=A123, ?topic=..., ?q=.... Recents carry a kind: paper opens Papers with ?q, topic opens Find with ?topic.
- Find: ONE results list (show 6, then inline "Show more" +12, never an overlay); the combobox appears only after 2+ typed characters; the topic override ("Try another topic") searches only on Enter and never writes to profiles; opening or closing a detail never sets an institution filter (only a pin click does; the chip, Back to my area or a new search clear it); Back restores the list exactly.
- Place entry is a typeahead over the local Census index; the user must pick a row; the server resolves the id and stores only geohash + label.
- Shared client state in ONE provider; TanStack Query provider in the dashboard layout, memory-only, cleared on sign-out, no refetch on window focus, recommendations stale ~30 min, radius commits after 400 ms idle.
- Map: maplibre loaded with next/dynamic ssr:false; one GeoJSON source aggregated by institution, layers not DOM markers, updated with setData, never recreated, removed on unmount; toolbar at top-left (Search this area only after the center moved beyond 25% of the radius, Back to my area, filter chip, tip that disappears after 10 s or first interaction); right-click "Search from here" (precision-5 geohash, label "Custom spot (not saved)"); rotation and pitch disabled; fitBounds with 48px padding on Back to my area; saved location circle renders from the saved profile location on every mount without a click; reduced-motion means duration 0; window.__map exists only when NODE_ENV !== 'production'; missing key or tile failure shows a message while the list keeps working.
- Below 900px Find uses List/Map tabs (map.resize() when shown); the dashboard sidebar becomes a bottom bar below 768px.

## 9. Out of scope for now
Researcher accounts, messaging, embeddings, native app, custom map styling. Planned as separate briefs: saved-researcher notes and status, cold-email helper.