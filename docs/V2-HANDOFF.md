# Scholarly V2 handoff

Read this first, then `CLAUDE.md` (its "No guessing" rule applies: ask before any design or implementation decision, get the plan approved, then build mechanically). `SPEC.md` is the contract, but `docs/features/PLAN.md` and `DESIGN-VISION.md` still describe the old Phase 1 and need updating once V2 is approved.

## Branch and PR state
- Work only on `scholarly-v2`. **Never commit or push to `main`.** Backup of the old state: branch `backup-before-v2`. `main` stays at `324b6a6` until Jeremías says he is happy.
- Draft PR #1 (`scholarly-v2` to `main`): https://github.com/SpacetimeBAB/Scholarly/pull/1 . Review requests to the author fail (422); ignore that.
- Source of truth is Jeremías's local folder `/Volumes/JERE_DISC/JERE/scholarly`, not GitHub. Never read, print or commit `.env.local`, `.env.test.local`, `.auth/`.
- Commit messages end with the `Co-Authored-By` and `Claude-Session` lines. PR bodies keep their attribution lines at the top and bottom.
- Build one screen at a time. Phase 2 (backend audit, migrations needing his approval first, never run SQL on the live DB) and Phase 3 (Terms, Privacy, Cookie notice) come after the four screens.

## Built so far (Screen 1)
Shell, Home, About, sliding pill nav. Dashboard, Researchers, Papers and Login are `NotBuilt` stubs. Login is a stub because it needs the globe screen, Google sign-in and Turnstile.

- `src/styles/tokens.css`, `globals.css`: tokens from his sketch only (`--page #f7f7f8`, `--panel #fff`, `--ink`, `--highlight #9aa0f7` periwinkle, `--blue`, `--cobalt #2a4fb8`, `--cobalt-deep`, `--redact #dcdee4`, `--hairline`, `--glass`). Fonts: Inter (UI), Newsreader (serif headline), Caveat (handwriting; About page and mockups).
- `src/ui/PillNav.tsx`: one shared floating pill. `site` variant (Home / About / Research) is always visible. `app` variant (Dashboard / Researchers / Papers) is hidden until the logo is hovered, focused or tapped, then the labels play `Scramble`. One highlight slides between links without a page reload (measured with `offsetLeft`, transform and width only). Logo outline uses `:focus-visible` only.
- `src/ui/Scramble.tsx`: the rapid word-scramble. It is a loading and menu-open animation only. **Do not scramble on hover between nav items.**
- `src/features/home/`: `Hero.tsx`, `Hero.module.css`, `layout.ts` (deterministic paper builder), `vocabulary.ts` (field words), `random.ts`. Home is one full-viewport 4-column redacted paper. The cobalt "Scholarly", the tagline and the "Explore research →" pill sit inline in column 3, at about 45% of the viewport height on desktop (flex stack, no fixed paragraph count). Every bar is a real inline element that becomes a real word as progress grows. Phone: one column, tablet: two, headline paragraph first.
- `src/storage/progress.ts` + `useProgress.ts`: local-first progress (`scholarly.progress.v1`: counts of account / email / paper_read / search, field, firstSeen). Score weights 6 / 8 / 3 / 1, full at 40, founder message after score 40 and 60 days. Storage errors throw; nothing is swallowed.
- Server and infra kept from before: `src/proxy.ts` (CSP nonce, auth redirects, public read-only API allowlist), `src/lib/api/guard.ts` (`requireApiUser`, `requireApiAccess` with a stricter anonymous per-IP limit), `src/lib/openalex`, `recommendations`, `papers` (mapper, ranking, reader), `ai/provider.ts` (no provider connected on purpose), Supabase clients in root `lib/supabase/`, `supabase/migrations/`.
- Tests: `UNIT_ONLY=1 npx playwright test --project=unit` (progress and reader, 10 pass). Old e2e specs were deleted with the old UI; write new per-screen specs. Before pushing: `npx tsc --noEmit`, `npx eslint src tests`, unit tests, `next build`.

## Rules from Jeremías (hard)
- Look: only his sketches and the Home mockup. **No dark mode.** Unified white panels with hairline dividers, not fragmented bordered cards. Frosted glass only for the floating nav pill and modals.
- No mock or fallback data hiding broken features. Show a clear empty or error state. Keep everything on-site (in-app reader and email composer); don't just link out.
- "Researchers" and "professors" are both fine by context. Never store researcher emails or phones. Photos only with usage rights; otherwise initials.
- Top bar is one component with changing links; **all pill navs slide** their highlight.
- Comments in code: short ones saying what each piece does (for example `// Fetches Researcher data`).
- Always say which `.claude/skills/` files you read and how they shaped the work. Read the relevant skills before coding each screen (`apple-design`, `web-design-guidelines` plus its `references/command.md`, `emil-design-eng`, `emil-apple-design`, `animate`). `web-design-guidelines/references/command.md` is committed locally (pinned upstream SHA in its SKILL.md); never fetch it from the network.
- Home scroll-down sections are postponed until Dashboard, Researchers and Papers exist.

## Decisions already made
- Onboarding (approved, mockup reviewed, copy to be kept short): pick big fields, then subfields (at least one), then an optional "what excites you" note mapped to OpenAlex topics. Behaviour (searches, saves, reads, emails) keeps refining weights. Steps 1 and 3 skippable. Subfields fill the "Researching: ▾" dropdown. Mockup: https://claude.ai/artifact/BKMMtU7psA5GTokSCrXSUr . The free-text note is personal data (users may be minors): local or own-account only, and the Privacy page must say so.
- AI box: 5 messages a day, provider is a placeholder, bring-your-own keys stay in the browser only, with a disclaimer.
- Email: in-app composer, send via the student's Gmail sign-in or keep a local draft.
- Login (wireframe, `/mnt/project-files/Scholarly 2.pdf`): centered white card over an Earth globe that sways with paper icons flying off; Log in / Sign up toggle; "Join us to understand all this jargon"; email and password; Google sign-in; Cloudflare Turnstile. Research when signed in goes straight to the Dashboard, otherwise to login. Google OAuth is in verification on his side; Turnstile comes later. Show an honest "not configured" state until keys exist.
- Home button text is "Explore research →".

## Next: Screen 2, Dashboard / Research
From his wireframe: a "Researching: ▾" dropdown (several areas at once); an "Anything on your mind?" AI box (5 free messages a day, no provider, BYO key); recommended reads; nearby research with distance and "working on", ranked by interest and distance. Keep users on the site. Ask clarifying questions before coding, show a mockup or plan first, build it in the Home look (white panels, hairline dividers, periwinkle highlight, serif and sans type), and use the app pill nav variant. Then: Screen 3 Researchers (People list and Map with MapLibre/MapTiler, "still at the university" verification, in-app composer), Screen 4 Papers (search, foundational papers, in-app reader, abstract-only when paywalled). Paywalled-paper sources are a later discussion; do not start it.

## Gotchas
- Next 16.3 and React 19: read `node_modules/next/dist/docs/` before using Next APIs (`AGENTS.md`).
- Delete `.next` before committing; stale types break `tsc` after routes are removed.
- Sandbox cannot reach OpenAlex or a real Supabase; use a fake Supabase env for screenshots. Use `executablePath: '/opt/pw-browsers/chromium'` with `--no-sandbox`.
- Random sort comparators differ between Node and Chrome and caused a hydration warning; use seeded Fisher-Yates only.
- Gmail send scope: believed "sensitive" (not "restricted"); confirm against Google's scope table before launch.
