# CLAUDE.md

Guidance for Claude Code in this repo. `@AGENTS.md` carries the auto-generated Next.js block.

@AGENTS.md

## Mandatory for every task (in this order)
1. Read `PLAN.md`, `DESIGN.md`, and the `.claude/skills/` file that fits the task (`apple-design`, `web-design-guidelines` + `references/command.md`, `emil-design-eng`, `animate` for motion).
2. Work only on the assigned scope. Anything else you notice: fix it only if it is an obvious consistency issue and tell the owner, otherwise ask.
3. Before finishing run `npx tsc --noEmit`, `npx eslint src tests`, the unit specs, and audit the change against `DESIGN.md` (and screenshots at desktop, tablet and phone widths for UI work).
4. Update `PLAN.md`, then report: pass/fail results, which skills you read and how they shaped the work.

## No guessing
All design authority belongs to Jeremías. Never guess a design or implementation decision (naming, behavior, data shapes, UX, defaults, scope, copy). If unsure, ask one specific question at a time. Investigate and plan first, get approval, then implement mechanically. Creative ideas are welcome as options, never shipped silently.

## Branches and safety
- Work only on `scholarly-v2` (PR #1). Never commit or push to `main`; it changes only when Jeremías says everything is ready. Backup branch: `backup-before-v2`.
- Source of truth is his local folder, not GitHub. Never read, print or commit `.env*` or `.auth/`.
- Never run SQL on the live database. Ship idempotent files in `supabase/migrations/` and wait for his approval.
- Commit messages and PR bodies keep the attribution lines the session gives.

## Project
Scholarly helps high-school students find researchers near them and read papers. Next.js 16 App Router, TypeScript, Supabase, OpenAlex (server only), MapLibre/MapTiler. `SPEC.md` is the contract, `docs/V2-HANDOFF.md` the V2 notes, `DESIGN.md` the look, `PLAN.md` the checklist.

## Commands
```bash
npm run dev                                   # dev server on :3000
npm run build                                 # production build
npx tsc --noEmit                              # typecheck
npx eslint src tests                          # lint
UNIT_ONLY=1 npx playwright test --project=unit  # unit specs (no server needed)
```
Full e2e needs `.env.local`, `.env.test.local` and a disposable Supabase user. Delete `.next` before committing. The sandbox cannot reach OpenAlex or a real Supabase.

## Architecture
- `src/proxy.ts`: CSP nonce, security headers, Supabase cookie refresh, JSON 401 for protected `/api/*`. Research APIs are public (see its allowlist).
- `src/app/api/*` start with `requireApiUser` or `requireApiAccess` (`src/lib/api/guard.ts`): session, rate limit, origin check, validators.
- OpenAlex only through `src/lib/openalex/client.ts`; recommendations in `src/lib/recommendations/`, papers in `src/lib/papers/`. Bump `algorithmVersion` / `PAPERS_VERSION` when matching changes.
- Local-first state: `src/storage/` (`progress.ts`, `preferences.ts`), read with `useSyncExternalStore` so hydration matches.
- UI: `src/ui/` shared pieces (PillNav, Scramble, Modal), `src/features/<screen>/` per screen, tokens in `src/styles/`.
- Location privacy is a hard rule: only a precision-5 geohash and a place name are kept; raw coordinates and ZIPs are dropped immediately.

## Conventions
- Follow `DESIGN.md` exactly. No mock data, no dark mode, no handwriting fonts, glass only on pill navs and modals.
- Short comments label what each piece does (for example `// Fetches researcher data`).
- Use the shared `Modal` (native `<dialog>`), never `window.prompt/alert/confirm`.
- Values cached by Next's data cache must be plain JSON.
- Use `executablePath: '/opt/pw-browsers/chromium'` with `--no-sandbox` for screenshots.
- Never weaken an assertion to get green.
