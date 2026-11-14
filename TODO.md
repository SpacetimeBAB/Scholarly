# Scholarly TODO
Full history with evidence: docs/archive/TODO-phase7.md. Features are built from briefs in docs/features/. Tick an item only with test or request evidence.

## Done (all confirmed working by the owner)
Auth and onboarding, location and consent, ZIP and place picker, geo-first recommendations with current-affiliation filter, topic override, Find page with map and toolbar, right-click search, Saved researchers and papers views, Papers (tuned ranking, abstracts, arXiv/publisher/PDF links, show 5 more), recents, server hardening (guard, validators, OpenAlex client), DB tune-up.

## Next
- [x] csp-headers: nonce CSP, security headers (docs/features/csp-headers.md)
- [ ] launch-readiness: README, env and migrations doc, dead-code cleanup, signup-to-saved happy-path e2e, Vercel checklist (docs/features/launch-readiness.md)
- [ ] ux-quality: loading/empty/error states, accessibility, mobile pass, console warnings

## Known test gaps (fix inside the brief that touches them)
- Blocked-host retry test on Find (the retry UI exists; the test could not trigger it)
- Missing MapTiler key behavior unverified; console allow-list for WebGL GPU-stall warnings

## Later (own briefs)
- Saved-researcher notes and status; cold-email helper; researcher accounts
- Shared rate-limit and cache store: only once deployed with real traffic

## Owner checklist (dashboard only; Luna cannot do these)
- [ ] Supabase Auth: Site URL and redirect allowlist set to the production domain (remove localhost), email confirmation required, CAPTCHA on signup, minimum password length raised
- [ ] Drop the profiles DELETE policy unless a delete-account flow is built
- [x] Rotate the OpenAlex key (unconfirmed); keep keys out of chat and logs
- [ ] MapTiler key restricted to the production domain; review the free-plan limits and its non-commercial license before a public launch
- [ ] Review Supabase Security and Performance advisors; run `npm audit --omit=dev`
- [ ] Privacy policy, terms, and an under-13 decision before a public launch (get legal review; this is not legal advice)