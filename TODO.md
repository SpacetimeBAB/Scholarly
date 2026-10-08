# Scholarly TODO

- [x] Normalize OpenAlex institution webpage IDs to `https://api.openalex.org/institutions/{id}`.
- [x] Authenticate institution fallback requests with the same `OPENALEX_API_KEY` used for Works.
- [x] Runtime-verify New York at 500 km: geohash `dr5re`, 50 works, 130 unique institution references, 78 resolved candidates, 13 matches within 500 km.
- [x] Verify the dashboard response renders the `Nearby research` list when recommendations are returned.
- [ ] Phase 7b: add the MapLibre visualization after 7a runtime validation passes.
Fix the URL construction issue: transform OpenAlex institution IDs from their webpage form (https://openalex.org/I...) to the correct API endpoint (https://api.openalex.org/institutions/I...) before the fallback request. Confirm this fallback uses the same authenticated API key as the main Works request. Re-run the New York/500km test end-to-end and confirm results actually render in the dashboard's "Nearby research" panel — not just that candidateCount is correct in logs. Update TODO.md to mark this implemented and verified.