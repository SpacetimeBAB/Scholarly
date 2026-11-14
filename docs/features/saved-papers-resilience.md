# saved-papers-resilience

**Goal:** Saved papers always shows the user's list instantly; abstracts and links fill in afterward, and a failure never blocks the list.

**Why:** with real data the enrich call returns 502 after a long wait and the whole view says "Unable to load saved papers". That contradicts SPEC §7 (stored-field fallback).

**Behavior**
- Stored rows (Supabase, keyset-paginated, 50 per page) render immediately as paper cards using stored title, authors, year, venue, link and stored links, with a skeleton where the abstract goes.
- Enrichment runs afterward through the shared query provider in chunks of at most 20 valid ids, up to 3 chunks in parallel; each chunk merges in as it arrives. Timeout 10 s per chunk, one retry on timeout or 5xx. A failed chunk leaves its rows as stored fields.
- One quiet notice, "Some details couldn't load", with a Retry button that re-requests only the failed chunks.
- "Unable to load saved papers" appears only if the Supabase read of the stored rows fails.

**Decisions (made; don't relitigate)**
- /api/saved-papers/enrich accepts at most 20 ids (^W\d{1,15}$, else 400), returns 200 {results, missing}; an upstream failure returns a generic 502 or 503 JSON, which the client treats as non-fatal. Chunk-level 24 h cache, plain JSON only. A dedicated works-batch timeout (10 s) lives in the shared OpenAlex client config.
- Root cause evidence: `openalex_fail endpoint=works kind=bad_response status=400 ms=215` on POST /api/saved-papers/enrich with a small saved list. OpenAlex rejected the request as malformed (not slow, not rate-limited, not oversized). Reproduce with the exact filter the route builds (print it with the key removed), read OpenAlex's 400 `message`, and verify with ONE live request which filter name works for works by id (`openalex:` vs `ids.openalex:` vs `id:`). Also check id normalization: stored ids may be in URL form (https://openalex.org/W123) or differ in case; normalize to the short W form and drop anything invalid before building the filter. Fix the cause, and keep the resilience behavior regardless.
- Make failures diagnosable forever: for kind=bad_response the shared OpenAlex client's sanitized log line also includes `detail=<first 160 characters of OpenAlex's error "message" field>` (never the URL, query or key). Add a pure test that the line never contains the key or "api_key" and that detail is truncated.
- Check the Saved researchers view for the same fatal-on-enrichment pattern and fix it if present (it should keep placeholder rows plus the notice).

**Scope:** the saved-papers hook, view and paper card, the enrich route, the shared OpenAlex client's timeout config, the saved researchers view if needed, tests/saved-papers.spec.ts.

**Acceptance (becomes tests/saved-papers.spec.ts)**
1. With the enrich endpoint delayed 15 s (page.route), stored rows are visible within 2 s with skeletons; after the timeout the rows remain and the notice shows.
2. Enrich returns 502: rows render, the notice and Retry show; Retry makes exactly one new request per failed chunk; on success abstracts appear and the notice disappears.
3. 25 valid saved ids produce exactly 2 enrich requests of at most 20 ids each (seed rows for the test user and clean them up); invalid ids never reach the route.
4. The Supabase read of saved_papers returning 500 (page.route) shows "Unable to load saved papers" with a Retry; no other failure ever shows that message.
5. Saved researchers: an enrich failure keeps the rows and shows the notice.
6. papers.spec.ts and saved.spec.ts still pass.
7. A real enrich request for the test user's saved papers returns 200 with at least one resolved paper (abstract or links), and the log line for a deliberately invalid filter includes a detail field (pure test).

**Out of scope:** new paper features, rate-limit changes.

**Owner checks:** load Saved papers with your real account and confirm the list appears immediately and abstracts fill in; note how many enrich requests appear in Network and how long they take.