# Scholarly

Scholarly helps high-school students discover researchers nearby.

## Stack

Next.js App Router, TypeScript, Supabase Auth/Postgres/RLS, OpenAlex, TanStack
Query, MapLibre GL, MapTiler, and Playwright.

## Setup

1. Install Node.js 20+ and run `npm install`.
2. Copy `.env.example` to `.env.local` and add the Supabase, OpenAlex, and
   MapTiler values. Never expose the OpenAlex key to the browser.
3. Paste each file in `supabase/migrations/` into the Supabase SQL editor in
   filename order.
4. Create a disposable confirmed test account, copy `.env.test.example` to
   `.env.test.local`, and set `TEST_USER_IS_DISPOSABLE=1`.
5. Run `npm run dev`, then open `http://localhost:3000`.

## Environment

| Variable | Source | Visibility |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project API settings | Public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase API settings | Public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy Supabase API setting | Public |
| `OPENALEX_API_KEY` | OpenAlex account | Server only |
| `NEXT_PUBLIC_MAPTILER_KEY` | MapTiler account | Public, domain restricted |
| `NEXT_PUBLIC_MAP_STYLE` | MapTiler style URL | Public, optional |
| `CSP_REPORT_ONLY` | Temporary diagnostics switch | Server |
| `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` | Disposable test account | Tests only |
| `TEST_USER_IS_DISPOSABLE` | Explicit reset opt-in (`1`) | Tests only |

`src/lib/env.ts` validates Supabase server configuration on first use and
names the missing variable in its error.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run test:e2e` | Playwright suite |
| `npm run lint` | ESLint |
| `npm run build:institutions` | Rebuild OpenAlex institution data |
| `npm run build:places` | Rebuild Census place data |

`postinstall` copies the MapLibre worker and is idempotent. Data is bundled
from `data/` modules; `data/zcta.json` is generated from the Census ZCTA file kept at `data/source/2026_Gaz_zcta_national.txt` (no script regenerates it yet).
Institutions come from the OpenAlex institution export, places from the Census
places index, and ZIP centroids from the Census Gazetteer.

## Structure and architecture

`src/app` contains pages and API routes. `src/lib/recommendations` owns
geo-first matching and ranking; `src/lib/papers` owns paper mapping/ranking;
`src/lib/openalex/client.ts` is the only OpenAlex client; `src/lib/api/guard.ts`
owns API authentication, origin checks, and rate limits. The dashboard layout
owns the in-memory TanStack Query provider. `proxy.ts` refreshes Supabase
cookies, applies CSP/security headers, redirects protected pages, and returns
JSON 401s for APIs. MapLibre is dynamically loaded with SSR disabled.

## Security and privacy

Only a precision-five geohash, place label, and consent timestamp are stored.
Raw coordinates and ZIP codes are not stored or sent to OpenAlex. RLS limits
rows to their owner; the API guard authenticates every request. OpenAlex is
server-only, outbound links are HTTPS with `noopener`, and CSP uses a nonce.
Accepted risks: `style-src 'unsafe-inline'`, browser Supabase cookies are not
HttpOnly by design, the rate limiter is per instance until a shared store
exists, and claims-based auth can leave a revoked session valid until expiry.

## Testing

The setup project signs in with the disposable account. `resetTestUser()` clears
saved items, recents, and location through RLS while preserving onboarding and
interests; it refuses to run without `TEST_USER_IS_DISPOSABLE=1`. Playwright
uses one worker. Security runs last because its burst requests exercise rate
limits. For focused checks use `npx playwright test tests/saved.spec.ts` or
`npx playwright test tests/security.spec.ts tests/saved.spec.ts`.

## Deploy checklist

- Add all public variables in Vercel and the server OpenAlex key.
- Run the migrations in order and verify RLS policies.
- Restrict the MapTiler key to the production domain.
- Set Supabase Site URL and redirect allowlist to the preview/production URL.
- Confirm function limits support the 30-second recommendations and papers
  routes; the owner must verify the Vercel plan limits.
- Run `npm run build`, then check `/`, unauthenticated `/dashboard`, CSP nonce,
  map worker loading, Find, Papers, Saved, and auth redirects on a preview.

## Troubleshooting

If the map worker is missing, rerun `npm install` and inspect `public/maplibre`.
A 429 means the per-user route budget was reached; wait before retrying.
`openalex_fail` is a sanitized upstream failure log line; inspect its kind,
not the URL or query. Use `CSP_REPORT_ONLY=1` temporarily for CSP diagnostics.

## Owner checks (dashboard only)

- [ ] Supabase Auth: Site URL and redirect allowlist set to production (remove localhost), email confirmation required, CAPTCHA on signup, longer minimum password
- [ ] Drop the `profiles` DELETE policy unless a delete-account flow is built
- [ ] MapTiler key restricted to the production domain; review free-plan limits and non-commercial license before public launch
- [ ] Review Supabase Security and Performance advisors; run `npm audit --omit=dev`
- [ ] Privacy policy, terms, and an under-13 decision before public launch (get legal review)

## Roadmap

Front-end redesign and back-end optimization are planned with the owner before any code. Later ideas (each needs its own brief): saved-researcher notes and status, cold-email helper, researcher accounts, a shared rate-limit and cache store once deployed with real traffic. Known test gaps: blocked-host retry on Find, missing MapTiler key behavior, a console allow-list for WebGL GPU-stall warnings.
