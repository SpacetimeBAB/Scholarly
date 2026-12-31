# Scholarly

Scholarly helps high-school students discover researchers nearby and read their papers.

Next.js App Router, TypeScript, Supabase (Auth, Postgres, RLS), OpenAlex, MapLibre GL with MapTiler, and Playwright.

Docs: `SPEC.md` (contract), `DESIGN.md` (look), `PLAN.md` (checklist), `docs/DECISIONS.md` (product decisions), `CLAUDE.md` (working rules, commands, architecture).

## Setup

1. Install Node.js 20+ and run `npm install`.
2. Copy `.env.example` to `.env.local` and add the Supabase, OpenAlex and MapTiler values. The OpenAlex key is server only; the `NEXT_PUBLIC_*` values are public.
3. Paste each file in `supabase/migrations/` into the Supabase SQL editor in filename order.
4. Run `npm run dev` and open `http://localhost:3000`.

`UNIT_ONLY=1 npx playwright test --project=unit` needs no server or account. The other specs need a disposable, confirmed Supabase account in `.env.test.local` (copy `.env.test.example`, set `TEST_USER_IS_DISPOSABLE=1`). `npx playwright test security` sends bursts that trip the rate limit, so wait a minute before rerunning.

## Data

`npm run build:institutions` and `npm run build:places` rebuild the bundled data: universities worldwide (OpenAlex public snapshot, pinned at their campuses using IPEDS in the US and Wikidata elsewhere), US places (Census) and other cities (GeoNames, CC BY 4.0). `data/zcta.json` comes from `data/source/2026_Gaz_zcta_national.txt` (no script regenerates it yet). `npm install` also copies the MapLibre worker into `public/maplibre`; rerun it if the map worker is missing.

## Deploy checklist

- Add the public variables and the server OpenAlex key in Vercel.
- Run the migrations in order and verify RLS policies.
- Restrict the MapTiler key to the production domain.
- Set the Supabase Site URL and redirect allowlist.
- Check that the Vercel plan allows the 30-second recommendations, papers and PDF routes.

## Accepted risks

`style-src 'unsafe-inline'`; Supabase browser cookies are not HttpOnly by design; the rate limiter is per instance until a shared store exists; claims-based auth can leave a revoked session valid until expiry.

## Owner checks (dashboard only)

- [ ] Supabase Auth: Site URL and redirect allowlist set to production (remove localhost), email confirmation required, CAPTCHA on signup, longer minimum password
- [ ] Drop the `profiles` DELETE policy unless a delete-account flow is built
- [ ] MapTiler key restricted to the production domain; review free-plan limits and non-commercial license before public launch
- [ ] Review Supabase Security and Performance advisors; run `npm audit --omit=dev`
- [ ] Privacy policy, terms, and an under-13 decision before public launch (get legal review)
