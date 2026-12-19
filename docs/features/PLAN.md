# Scholarly Redesign — Plan of Action

Base: `main`, which now equals the owner's local folder (source of truth). Work on `main`; ask the owner before creating any branch.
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

## Decisions from the owner (answers to open questions)
- Terminology: "researchers" by default, "professors" fine where context fits (SPEC.md updated).
- Email composer: built in. Option A sign in with Gmail and send from the app; option B draft only (copy/open). Recipient address is typed by the student. Gmail send scope is a Google "restricted scope": needs OAuth verification before public launch (flag for Phase 3).
- Hero: professional-looking page of scribbled text. Words get deciphered into field-specific terms (physics: "quantum chromodynamics", "black holes") as the user makes an account, sends an email, reads several papers. After sustained use over a couple of months, the founder message appears.
- Decipher effect also applies site-wide as a loading transition (text rapidly "deciphers" while content loads). Respect prefers-reduced-motion.
- AI box: 5 messages/day free. Provider NOT chosen: build a provider-agnostic interface with a placeholder, no provider hooked up (decide later). BYO key lives only in the browser (localStorage) with a visible disclaimer. Answers anything appropriate, science-leaning.
- Photos: only where reuse rights are clear (Wikimedia Commons license + attribution); otherwise initials.
- "Still at university": latest-paper affiliation in last 2 years + "verified recently" badge.
- Papers: embed open-access PDFs in an in-site reader; paywalled = abstract + link. (Sci-Hub style sources: owner wants to discuss later; NOT now, and legal risk to be discussed.)
- About: use public/images/Jeremias-Branger.png; story text placeholders for now.
- Logo: keep public/images/scholarly_trans.png until owner delivers the redesign.
