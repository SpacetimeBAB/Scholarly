# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# No guessing
All design authority belongs to the human. Never guess a design or implementation decision. If anything is ambiguous — naming, behavior, data shapes, UX, defaults, scope boundaries, prompt wording — STOP and ask with the ask-user-question tool before proceeding. If you are "a little unsure," you are unsure: ask. A wrong guess is far more expensive than a question. Ask early, ask specific, one question per call.

Concretely: first investigate and plan rigorously (asking the user design questions along the way), get the plan approved by the user, and only then implement. Implementation should be mechanical execution of an approved plan — not interpretation.

Creativity is still welcome where it helps students (UI polish, copy, interaction ideas): propose it as an option and let the human choose; don't silently ship it.

@AGENTS.md

## Project

Scholarly helps high-school students find researchers near them and search papers. Next.js 16 App Router + TypeScript, Supabase (auth, Postgres, RLS), OpenAlex (server-side only), MapLibre/MapTiler, TanStack Query, Playwright. `SPEC.md` is the authoritative contract (it wins over code), `docs/features/<name>.md` are per-feature briefs.

## Commands

```bash
npm run dev               # dev server on :3000 (Playwright expects this baseURL)
npm run build             # production build
npm run lint              # eslint
npx tsc --noEmit          # typecheck (no script; run it before specs)
npm run test:e2e          # full Playwright suite
npx playwright test tests/saved.spec.ts          # one spec
npx playwright test tests/papers.spec.ts -g "name"   # one test
npm run build:institutions / build:places        # regenerate bundled data/ from OpenAlex / Census
```

- There are no unit tests; all tests are Playwright e2e against a running dev server (it does not start one for you — reuse one that already responds).
- Specs need `.env.local` plus `.env.test.local` (a **disposable** confirmed Supabase account, with `TEST_USER_IS_DISPOSABLE=1`). The `setup` project signs in and writes `.auth/user.json`; `resetTestUser()` in `tests/helpers/` wipes saved items/recents/location and refuses to run without that flag.
- Playwright runs with one worker and project dependencies. `security.spec.ts` runs last on purpose: its burst requests trip the per-user rate limit, so run it last or 60s+ after other specs.
- `e2e/map.spec.ts` is outside `testDir` (`./tests`) and is not run by the config.
- Read `test-results/*/error-context.md` after a failure. Never run SQL against the live DB: ship idempotent files in `supabase/migrations/` and tell the owner to run them in the Supabase SQL editor in filename order.

## Architecture

- **`src/proxy.ts`** (Next 16's replacement for middleware) runs on every request: refreshes Supabase cookies, sets a per-request nonce CSP (`src/lib/security/csp.ts`) and security headers, redirects unauthenticated `/dashboard*` and `/login/signup-interests/*` to `/`, and returns JSON 401 (never a redirect) for `/api/*`. `CSP_REPORT_ONLY=1` switches to report-only.
- **API routes** (`src/app/api/*`) all start with `requireApiUser(key, limit)` from `src/lib/api/guard.ts`: session check (`getClaims`, falling back to `getUser`), per-user in-memory rate limit (`src/lib/rate-limit.ts`, per instance), plus `isAllowedOrigin` on mutating methods and the shared validators (geohash, page, etc.). Errors are generic JSON. `src/lib/api/timing.ts` adds `Server-Timing` headers and a slow-request log.
- **OpenAlex** is reached only through `src/lib/openalex/client.ts` (key attached server-side, per-endpoint timeouts, classified failures, one sanitized `openalex_fail` log line with no URL/query). Raw API shapes are mapped to shared types in one module each (`src/lib/papers/mapper.ts`, `src/lib/recommendations/`). Grep for an existing helper before adding one.
- **Recommendations** (`src/lib/recommendations/`): geo-first. A bundled index of US institutions (`data/openalex-institutions.json`) supplies candidates within the radius, then OpenAlex works/authors are queried and filtered, scored, and ranked. All weights and constants live in `MATCH_SCORE_CONFIG` in `matching.ts`; bump `algorithmVersion` (part of the cache key) whenever matching or filtering changes. Papers have the equivalent `PAPERS_VERSION`; the server returns a pool and `src/lib/papers/ranking.ts` re-ranks it in the browser.
- **Location privacy** is a hard constraint: only a precision-5 geohash, a place label, and a consent timestamp are persisted. Raw lat/lng and ZIPs are reduced to a geohash server-side immediately and are never stored, logged, cached, or sent to OpenAlex. Profiles are written only when a request has `persist: true`; searches never write. Place labels come from the local Census index (`data/places.json`, `src/lib/places.ts`), not a third-party geocoder.
- **Supabase clients** live in root-level `lib/supabase/` (browser `client.ts`, server `server-client.ts`, generated `database.types.ts`) — outside `src/` — while the proxy's cookie client is `src/utils/supabase/middleware.ts`. Every table has RLS with own-rows-only policies written as `(select auth.uid())`; saved items are capped at 200/user by trigger (error `SC200`).
- **Dashboard** (`src/app/dashboard/`): the layout owns a memory-only TanStack Query provider (cleared on sign-out); Find (`researchers/`) keeps shared client state in one context (`researchers-context.tsx`) and a MapLibre panel loaded with `next/dynamic` and `ssr: false`. The MapLibre worker is copied to `public/maplibre` by `postinstall` (rerun `npm install` if the map breaks).
- `src/lib/env.ts` validates server env lazily and names the missing variable. `OPENALEX_API_KEY` must never reach the browser; public vars are only the Supabase URL/keys and the MapTiler key/style.

## Conventions worth knowing

- UI copy says "researchers", never "professors"; never store or show emails/phone numbers; outbound links are https with `target="_blank" rel="noopener noreferrer"`.
- Use the shared native `<dialog>` component (`src/components/Modal.tsx`), never `window.prompt/alert/confirm`.
- Values cached through Next's data cache must be plain JSON (no `Map`/`Set`/`Date`).
- `AGENTS.md` holds only the auto-generated Next.js block (rewritten by `next dev`); consult `node_modules/next/dist/docs/` before using Next APIs. Keep human rules here, not there.
- Docs map: `SPEC.md` contract, `docs/features/` active briefs, `docs/archive/` finished work and history (e.g. the old static-site migration notes). When a feature ships, move its brief to the archive.
- Finish a task by running lint, `npx tsc --noEmit`, and the relevant spec; never weaken an assertion to go green. Never print or commit secrets.
