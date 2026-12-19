# test-selectors

**Status:** not started. Do this together with, or right after, the front-end redesign, because the markup is about to change.

**Goal:** `smoke.spec.ts` and `saved.spec.ts` pass reliably and survive markup and CSS changes.

**Why:** on 2026-12-14 both failed with a live server. `smoke` waits 30 s on `[class*="researcherList"] button`, a CSS-module class name that changes with any style refactor, and on a live OpenAlex query. `saved` saves real search results, then expects counts to match, so live data changes break it. `location.spec.ts` and a few other specs also use class-name selectors. The earlier brief (now merged into `location.md`) already required `data-testid` selectors and seeded data.

**Work**
1. Add `data-testid` attributes to the redesigned UI for: researcher list and row, saved-researcher row, saved-paper row, map preview, Find/Saved toggle, and the main headings and buttons the specs click. Agree the names with the owner first.
2. Replace every `[class*="..."]` selector in `tests/` with `getByTestId` or role/label queries. Grep `tests/` for `class*=` to find them all.
3. `saved.spec.ts`: seed saved researchers and papers directly through the test user's Supabase session (`resetTestUser` first) instead of saving live search results. Split the single long flow into focused tests (Home counts, saved researchers list, unsave, saved papers, pagination).
4. `smoke.spec.ts`: seed the saved location, then compare `data-institution-count` with the distinct institution ids from the `/api/recommendations` response, not visible rows. Where a live OpenAlex call is unavoidable, assert on structure and retry once on a 5xx.
5. Run the full suite once at the end; `security` runs last by config order.

**Done when:** `npm run test:e2e` passes twice in a row with no server started beforehand, and `grep -rn "class\*=" tests/` returns nothing.

**Out of scope:** new features, backend changes.
