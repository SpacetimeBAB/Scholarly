# PLAN.md: V2 build checklist

Branch: work only on `scholarly-v2` (PR #1 to `main`). Never touch `main` until Jeremías says everything is ready. Update this file at the end of every task.

## Screens
- [x] Shell: tokens, sliding pill nav, logo menu, Scramble
- [x] Homescreen: full-page redacted paper, inline "Scholarly" block (needs Step 2 fixes for 2-col and 1-col)
- [x] About / Founder (still uses a handwriting font: fix in Step 2)
- [ ] Login / Sign-up: globe with flying paper icons, email and password, Google sign-in, Turnstile. Currently an honest "not built" stub, not a dead-end redirect.
- [~] Dashboard / Research: first version built (PR #2); Step 4 fixes pending (single active area, 5 results, spacing, reason lines, more fields and custom interest, wireframe layout)
- [ ] Researchers (People list + Map): ranked list, profile, map with MapLibre/MapTiler, "still at the university" check, in-app email composer
- [ ] Papers: search, foundational reads, in-app reader, abstract-only when paywalled

## Cross-cutting
- [x] Local-first progress and preferences stores (this device only)
- [ ] Routing: Research and "Explore research" go straight to `/dashboard`; login optional (Step 3)
- [ ] Always-visible app pill + secondary Home/About/Research pill from the logo (Step 3)
- [ ] Remove handwriting font everywhere (Step 2)
- [ ] AI provider choice (box shows "not connected" until then)

## Phase 2: Supabase, security, real tests
- [ ] Read-only audit: schema, RLS, advisors, secrets, rate limits
- [ ] Migrations (need Jeremías's approval first; never run SQL on the live DB)
- [ ] Account sync of preferences and progress
- [ ] New per-screen e2e specs against a disposable test account
- [ ] Gmail send scope check; Turnstile; Google OAuth branding

## Phase 3: Legal
- [ ] Terms of Service
- [ ] Privacy Policy (must cover the free-text note, location geohash, local storage, minors)
- [ ] Cookie notice

## Later
- [ ] Home scroll sections (his wireframe pending)
- [ ] Paywalled-paper sources (discuss first)
