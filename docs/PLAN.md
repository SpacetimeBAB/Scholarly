# Scholarly Redesign — Plan of Action

Base: `pass0-attempt1` (the Next.js rewrite; `main` is the old static prototype). Work branch: `claude/project-thread-5srdlr`.
Rule: max 3 parallel workers; hard problems go to the coordinator; code comments are short "what this part does" labels.

## Phase 1 — Redesign (features from the sketches)
| # | Workstream | Contents |
|---|---|---|
| 1A | Shell & identity | Pill nav (public + app), logo/favicon, hover slide effect, design tokens refresh |
| 1B | Home + About | Scribble-to-readable hero, progress signal, founder milestone message, About scroll story |
| 1C | Local-first state | Logged-out localStorage store (fields, saved, progress) + sync to Supabase on login; multi-research-area switcher |
| 1D | Dashboard | "Anything on your mind?" AI chat (daily limit, BYO key), recommended reads, Nearby research w/ current work |
| 1E | Researchers | List+detail, combined match/distance score, People/Map switch, university click-through, affiliation freshness check |
| 1F | Papers | Search + foundational recommendations, **in-site reader** (open-access PDFs/abstract via OpenAlex) |
| 1G | Email composer | In-app draft helper using the researcher's papers |

Suggested order (3 at a time): **[1A, 1C, 1F]** then **[1B, 1D, 1E]** then **[1G + polish/a11y/mobile]**.

## Phase 2 — Backend, efficiency, security, real tests
1. Audit (read-only): Supabase schema, auth, RLS, advisors; secrets scan; API-key handling; duplicate/slow queries; rate limits on AI + email endpoints.
2. Write findings + **proposed migrations as files, not applied** → owner approves → apply.
3. Real tests (Playwright + unit): logged-out localStorage flow, logged-in sync, AI limit, rate limits. Real output reported; no stubs or silent fallbacks; errors surfaced in UI.

## Phase 3 — Legal & privacy
Data/cookie/localStorage/third-party inventory (Supabase, OpenAlex, MapTiler, AI provider, email) → Terms, Privacy Policy, Cookie/Storage Notice (+banner only if non-essential cookies) → list of items for legal review (minors/COPPA/FERPA-adjacent, professor data, BYO keys, email sending).

## Out of scope
Professor accounts / "scientist LinkedIn".
