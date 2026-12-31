# Scholarly — Spec

Authoritative contract. If code and this file disagree, stop and ask which is right before changing either. Tests (`tests/*.spec.ts`) are the living spec for UI behavior: keep them green and extend them. This file keeps only what code and tests cannot tell you.

## 1. Product
Scholarly connects high-school students with real research. A student picks a research interest and a coarse location, sees nearby researchers on a list and a map ranked by match and distance, opens details in place, saves them, and searches papers tuned to their interest. Tagline: "Where students become scholars."
- Audience is teenagers: plain language, helpful empty and error states, privacy that feels safe, not scary.
- The UI says "researchers" by default (one constant). "Professors" is allowed where context makes it accurate (e.g. About copy, email composer). OpenAlex cannot confirm titles, so results are suggestions, not guaranteed opportunities.
- Data comes from OpenAlex, plus the public NSF Award Search and NIH RePORTER databases for Nearby research (only a research area and a US state are sent to them, plus a researcher's name to NSF when an email draft to them is opened) (plus Wikipedia/Wikidata photos only when the license allows reuse, with attribution). Never scrape faculty pages. Never publish lists of researcher emails, and never show phone numbers or store either. The email composer may fill in a researcher's public work address (an NSF grant record, or the affiliation line of their own paper in OpenAlex, at their current university's domain only), looked up when it opens, never guessed, never stored, and never for someone on the removal list; the student can change it. Emails are sent only through the student's own Gmail sign-in, or copied/drafted locally.

## 2. Stack and conventions
- Next.js App Router (TypeScript), Supabase (auth + Postgres + RLS), OpenAlex (server-side only), MapTiler + maplibre-gl 6 (worker copied to public/maplibre by postinstall), TanStack Query, Playwright. No new dependency unless a feature brief names it.
- Styling: see DESIGN.md; tokens live in src/styles/tokens.css.
- One source of truth. ONE shared module each for: API guard, validators, OpenAlex client, paper mapper, rankPapers, shared types, and one config module per area (matching, papers). Grep before adding any helper, component or type.
- Accessible by default: keyboard, focus states, aria labels, prefers-reduced-motion, contrast. Be creative where it helps students; keep it maintainable.
- No window.prompt/alert/confirm. Modals use the shared native <dialog> component.
- Cached values must be plain JSON (never Map, Set or Date) when they pass through Next's data cache.

## 3. Workflow
See CLAUDE.md: the no-guessing rule (ask, plan, get approval, then implement) and the commands and test rules. Product decisions live in docs/DECISIONS.md, per-feature briefs in docs/features/.

## 4. Security and privacy (non-negotiable)
- **OpenAlex** is server-side only, through ONE shared client: attaches the key, per-endpoint timeouts, classifies failures (timeout, rate_limited, unauthorized, upstream_5xx, network, bad_response), logs one sanitized line per failure that never contains a URL, query string or key. Public env vars are only: Supabase URL and anon key, NEXT_PUBLIC_MAPTILER_KEY, NEXT_PUBLIC_MAP_STYLE.
- **Location:** ask consent first, with one plain sentence. Store only location_geohash (precision 5), location_label, location_consent_at. Never store, log, cache or forward raw coordinates or a raw ZIP. The browser rounds a device position to a geohash before sending it, and typed place text travels in a request body, never in an address. The server reduces any incoming lat/lng to a geohash immediately and uses the cell center as the origin; labels come from the local places index (Census and GeoNames) (no third-party geocoder). Profiles are written only when the request has persist:true (from "Use my location" and the City/ZIP confirm). Search this area, right-click search, topic searches and radius changes never write. "Remove my location" nulls all three columns.
- **API routes:** every route starts with the shared guard: session required (401 JSON), per-user rate limit with per-route budgets (recommendations 20/min, papers 30/min, researchers/[id] 60/min, saved-researchers 30/min, places 60/min), Origin check on POST/PUT/PATCH/DELETE (403), malformed JSON (400), generic JSON errors only. The shared validators module owns: geohash ^[0-9bcdefghjkmnpqrstuvwxyz]{5}$; placeId <= 32 chars [A-Za-z0-9_-]; researcher id ^A\d{1,15}$; work id ^W\d{1,15}$; topic 2-100 chars; radius integer 5-500; page integer 1-4; saved-researchers cursor `<ISO timestamp>|A<digits>` validated before use in any filter. ?debug=1 works only when NODE_ENV !== 'production'.
- **Removal list:** OpenAlex author ids in `data/removed-researchers.json` are never shown as a researcher (lists, name search, profiles, project profile links, preprint contacts). Paper author lists still name them.
- **Sign out** removes that account's copy of its work from the browser, once the account has it. Unsaved work stays; backups of replaced drafts, notes and papers are removed with the saved work.
- **Profile share links:** `/@name` and `/p/<32 hex>` are the only public views of a student's data. They read through `get_shared_profile_by_handle(name)` and `get_shared_profile(token)`; `student_profiles` itself is own-rows RLS. A row exists only while a link is on, so turning it off closes both. Names are written only by `claim_profile_handle` (3–30 letters, numbers or _, case-insensitive, reserved words blocked, one change per 30 days) and a used name never goes to another account: once changed away from, or its account deleted, only its SHA-256 is kept in `retired_handles` (migration `202612280001`). `/@name` allows one visitor 30 tries a minute and 200 an hour (counted in server memory); after migration `202612240003` only the server, using `SUPABASE_SERVICE_ROLE_KEY`, can call `get_shared_profile_by_handle`.
- **Age and deletion:** an account counts only once `user_metadata.age_ok` is true (13+, self-declared; the birth date is never stored) and `terms_ok` holds when the "I agree" box was ticked: until then nothing is saved to it and app pages send it to `/login/age`. Sharing (`POST /api/profile/share` and `/api/profile/handle`) and AI (`/api/papers/[id]/ai`) refuse everyone else (401/403); turning a link off and opening a shared link don't need it. `DELETE /api/account` needs a sign-in from the last 10 minutes, and uses `SUPABASE_SERVICE_ROLE_KEY` to delete the student's rows and then the sign-in; a new table holding student rows must be added to its list.
- **proxy.ts:** protected pages redirect to /; /api/* returns 401 JSON, never a redirect. The security headers and CSP live here and in next.config.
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
- Candidates are geo-first: a server-only index of ~9,300 education institutions worldwide (works_count > 1000); take those in the radius, keep up to 50 most research-active, query recent works restricted to them (max 2 pages of 100, skip works with more than 30 authors), then ONE batched authors call. Cache the derived result 24h with ALGO_VERSION in the key (bump it whenever matching or filtering changes), dedupe in-flight requests, never cache a degraded result.
- The Researchers screen sends coverAll: every institution in the radius is searched in batches of 50 (up to 8, same per-batch rules and cache), results are merged and all are returned (the Dashboard keeps one batch and the top 20). Batches run 4 at a time within 24 s; a failed or late batch marks the reply partial (all failing is an error), and a failed affiliation check marks it unverified. Wide searches are also limited to 60 batches per minute per student or IP.
- Hard filters: institution has coordinates; within radius; at least 1 matching work in the last 5 years; at least 5 total works; **current affiliation**: the matched institution is in the author's last_known_institutions AND, where dated affiliations exist, its latest year >= currentYear - 2. Failures are dropped before scoring; if the authors batch succeeded, candidates missing from it are dropped. If the batch fails, return unfiltered but uncached results.
- Score = 0.55 interest + 0.20 recency + 0.10 impact (log citations) + 0.15 proximity; all weights, caps and constants in one config object. Dedupe by author: two records at one institution merge when the last name matches and the first names match or one is only an initial (an initial that fits two different first names stays separate). At most 6 results per institution in the top 20; prefer candidates with 2+ recent matching works in the top 10. Every result carries matchReasons. Do not tune weights to flatter results.
- Presets map to OpenAlex topic field/subfield ids through one lookup table. A typed free-text topic is resolved to up to 3 OpenAlex topics with ONE cached /topics?search= call (7 days), and a title containing the typed phrase gets a boost inside the interest weight.
- "Last seen at <institution> · <year>" appears only in the detail view and never claims current employment.

## 7. Papers
Papers screen (centred): a Recommended / Foundational switch and a word search. Foundational (`/api/papers/foundational`) = most cited with the area in the title. Recommended (`/api/papers/recommended`, POST) follows the active area: it takes turns between papers related to ones read or noted in that area, profile keywords or an explained term (only where a paper also mentions the area), and recent open-access work in the area. Another of the student's areas with 3 or more papers read or noted adds at most one paper mentioning both, placed fourth. A paper read or noted counts in the area it is about (its title, OpenAlex topic labels or abstract name it), not the one active when it was opened; if none of the student's areas, it counts in none. A card says why for everything but the plain area papers. Only paper ids, those words and area names reach OpenAlex. Word search (`/api/papers?sort=relevance`). The reader draws open-access PDFs with pdf.js, fetched by `/api/papers/[id]/pdf` from the hosts in `src/lib/papers/reader.ts` only (30 MB, 20 s, redirects checked). Otherwise it shows the abstract and a link. Those sentences are never written by AI.

Pool of 25 per page (max 4 pages), cached 24h with PAPERS_VERSION in the key. The server returns the pool with interestMatch (1: primary topic or subfield matches the interest, 0.5: field only) and relevanceRank; the browser orders with the pure rankPapers (0.7 relevance + 0.3 interest, weights in config) so the "Tuned to <interest> · Turn off" toggle needs no request. The list shows 5, then "Show 5 more" reveals from the pool, and only when the pool is exhausted fetches the next page. Link buttons: one per destination (Publisher omitted when it resolves to arXiv; "arXiv" with a preprint tooltip; Free PDF omitted when hosted on arXiv). Saved papers are enriched live through /api/saved-papers/enrich (one batched call, cached) with stored fields as fallback.

## 8. Behaviors that must not regress
- Routes: /dashboard, /researchers, /papers, /projects/[id]. A paper link into Papers carries ?id=W…&q=title (the reader); ?q= alone is a search.
- arXiv link swap: /abs/[id] and /pdf/[id] (new and old-style IDs, version and .pdf endings) open the paper in the reader with no account and no Welcome screen, always the latest version; an unknown or malformed ID shows a notice linking to arXiv and Papers. These pages are noindex, and `src/proxy.ts` must list them in its matcher (IDs contain dots).
- Researchers: opening or closing a detail never sets a university filter (only a pin click does; a clear control or a new search removes it); going back restores the list exactly.
- Place entry is a typeahead over the local place index (US: Census; elsewhere: GeoNames cities over 5,000 people, CC BY 4.0, credited on About; ZIP codes are US only); the user must pick a row; the server resolves the id and stores only geohash + label.
- Map: maplibre loaded with next/dynamic ssr:false; GeoJSON sources (search circle, centre dot, one point per university) with layers, not DOM markers, updated with setData, never recreated, removed on unmount; toolbar at top-left (Search this area only after the center moved beyond 25% of the radius, Back to my area); right-click "Search from here" (precision-5 geohash, label "custom spot (not saved)"); rotation and pitch disabled; 48px padding when fitting the circle; reduced-motion means duration 0; window.__map exists only when NODE_ENV !== 'production'; missing key or tile failure shows a message while the list keeps working.
- In Map view, double-clicking a researcher (or "View profile" on the selected row, for keyboard and touch) opens their profile in People and keeps the searched spot and radius.
- Distance slider (20 to 300 miles, default 100) shared by People and Map; the list shows 5 researchers, then "Show 5 more".
- If the map is hidden behind a tab or switch, call map.resize() when it is shown.

## 9. Out of scope for now
Researcher accounts, messaging, embeddings, native app, custom map styling. Planned as separate briefs: saved-researcher notes and status. (Cold-email composer is now in scope: see docs/DECISIONS.md.)