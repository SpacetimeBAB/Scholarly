# PLAN.md: V2 build checklist

Branch: work only on `scholarly-v2` (PR #1 to `main`). Never touch `main` until Jeremías says everything is ready. Update this file at the end of every task.

## Screens
- [x] Shell: tokens, sliding pill nav, logo menu, Scramble
- [x] Homescreen: full-page redacted paper; "Scholarly" + tagline inline at ~45% height on 4, 2 and 1 columns; two redacted lines, then "Explore research →" (left-aligned) with bars beside and below
- [x] About / Founder (Dec 30): full-screen opening (Founder, photo, greeting, Home's quiet "Scroll ↓" cue), then his story as the visitor scrolls: cold emails (text left, his real sent-emails picture right, always whole on the page; click or tap opens it big; no stat counter), the "numbers game" as three identical emails piling up, "So what did I do?" with the mark drawing itself, and his profile. One 1280px grid for every section. Wording is his; changed: "NSF and NIH grants", "No sign-in needed to explore" (awaiting his OK). `src/features/about/`.
  - [x] Buy me a coffee button (`COFFEE_URL` in `src/features/about/config.ts`; empty hides it); its under-18 rule is still unconfirmed
  - [x] Profile preview shows his published paper once it is out with sharing on (read every 2 minutes), a redacted paper ("Opening soon", no link) until then
  - [x] Review (Dec 30): the preview leaves the paper's pictures out; the error pages' styles moved to `src/styles/error-paper.css`, which ends the "preloaded but not used" console warning on every page
  - [ ] His profile public to search engines: switched ON Dec 30 by his choice after the preview (`PUBLIC_PROFILE.indexed` in `src/lib/seo/public-profile.ts`). Done: @name claimed, paper published, his OK after the preview; sitemap, page tags, structured data and the Privacy Policy line follow the switch. Open: his profile edits (drop "MIT soon", name of Dr. Matarese, abstract fragment) and Fermin's OK before merge
- [x] Login / Sign-up: Earth with flying papers (`src/ui/earth/`), email and password, password reset (added beyond the wireframe), Google button (off until Supabase has Google switched on). Open: Turnstile (later), check Supabase redirect URLs and reset email on the live site Headline is "Join a web of scholars" (his change, Dec 23).
- [x] Dashboard / Research: full-width panel, 17 fields plus custom interest, single active area, 5 nearby projects ("Show 3 more" reveals the next in the same ranking, up to 20), citation line for signed-in users. Open: one-line AI reason once a provider is connected
- [x] Dashboard "Nearby research" (Dec 26): active NSF and NIH grants near the student, as the real grant title over "University · Dr. Name · 19 mi"; widens 60 → 120 → 300 miles and says so; outside the US it lists nearby researchers. Each opens `/projects/[id]` with the summary, place and people (a profile opens directly only when one OpenAlex record with that name is at the university, ignoring tiny duplicates; otherwise the student picks from up to 5 matches by field and paper count, or searches by name, Dec 27; grant spellings of university names are recognized, and a name that could be several campuses never links directly, Dec 28). Profiles are looked up only when a name is clicked, not when the page opens (Dec 29). Fewer than 5 grants: up to 2 new preprints. The page lists the grant's publications (open in Papers) and has Show on map. No database changes.
  - [ ] Later: short plain-language lines from Haiku (cached); claimed professor accounts post what help they need
- [x] Onboarding: at least one research area is required on app pages (signed in or not); a signed-in student is then invited to start their profile
- [x] Welcome screen: signed-out students with no area choose "New here?" (pick fields) or "Already have an account?" (log in) on the Earth; signed-in students with none go straight to the fields
- [x] Onboarding ends with a location step, sits on a soft mist that clears onto the Dashboard, and has no log in link (Dec 24); reviewed Dec 25 (phone landing snap, reduced motion, late location answer fixed); the mist also waits for Papers and Researchers
- [x] 13+ check (Dec 27): email sign-up asks birth month and year; Google and older accounts are asked once at `/login/age`; under 13 deletes the account and blocks that browser for 24 hours
- [x] "Delete account" at the bottom of Profile (needs `SUPABASE_SERVICE_ROLE_KEY`; not yet tried on the live project)
- [x] "Change password" above it (Dec 31): asks for the current password; Google-only accounts are told there is none here. Not yet tried on the live project
- [x] "I agree" box with parent permission; deleting asks for a fresh sign-in (Dec 28)
- [x] Migration `202612280001` (retired @names kept scrambled): approved and applied to the live project Dec 28
- [x] Profile page is sign-in only; coarse location saves to the account; pictures show progress
- [x] Motion he picked (Dec 23): arc to the chosen researcher on the map; "students" turns into "scholars" on Home; "scholars" softly appears on the login card
- [x] Home no longer jumps while loading: the text above the headline is drawn once it has all arrived
- [x] Researchers (People list + Map): ranked list, profile (initials, current research, recent papers, ORCID/OpenAlex link), "Verified recently" badge (affiliation seen on a paper in the last 2 years), draft-only email modal, MapLibre/MapTiler map with university pins. Needs `NEXT_PUBLIC_MAPTILER_KEY`; distance slider (20 to 300 mi) with circle, show 5 more, Search this area, right-click search, double-click or "View profile" from the map list. Paper links go to `/papers?q=<title>`: Screen 4 must read `q`.
- [x] Name search on Researchers: top row, suggestions with affiliation and paper count, opens anyone's profile worldwide (`/api/researchers/suggest`); covered by `tests/name-search.spec.ts`
- [x] Worldwide researcher search (PR 11) reviewed for speed: works pages are fetched together, and researchers with accented or non-Latin names are no longer merged. Same initial alone no longer merges two different first names.
- [x] Email composer: To and Subject boxes, "Open in Gmail" (Dec 27)
- [x] Composer redesign (Dec 28): large two-column window with a writing guide, public address filled in when known, suggested subject, profile paper link or PDF line
  - [ ] Try the address lookup and the profile link on a preview with real data
- [x] Send from inside Scholarly via Gmail: built, switched off (`NEXT_PUBLIC_GMAIL_SEND`)
  - [ ] Try it with a real account, record Google's demo, get `gmail.send` approved, then switch on
- [ ] Researchers follow-ups: AI talking points (after a provider), photos/websites
- [ ] After launch: claimed professor accounts (own photo and posts). `profileContent()` in `src/features/researchers/helpers.ts` is where they plug in.
- [x] Dashboard "Anything on your mind?" searches real papers by meaning (OpenAlex `search.semantic`, `/api/ask`). Results show 3 at a time and open at `/papers?id=…&q=…`, a page with the paper's details until the reader is built (it links to the original). When OpenAlex turns a free search by meaning away, the student chooses: try again after a countdown, or match words (the results say so).
- [x] Papers: search, foundational and recommended shelves, in-app reader for open-access PDFs (pdf.js), abstract and publisher link otherwise, private notes, highlight "Questions?" field, covers that open into the reader
  - [x] Highlights (Dec 31): four pastel dots under "Questions?"; click a highlight to recolor, remove or ask. Saved like notes (no database change); Home's reader demo ends with a yellow one. `tests/highlights.spec.ts`. Not yet tried on a real iPad or a real two-column paper
  - [x] "Show more" adds rows to the same grid (four across at most, short rows start at the left); covered by `tests/papers-grid.spec.ts`
  - [x] Recommended papers follow the active area, and each read or noted paper counts in its own area (PR 27)
  - [ ] AI explanations and summaries (5 a day): built on Claude Haiku 5.5 with shared saved summaries, prompt caching and own key, switched off. Safeguards for students built (Dec 28): AI notice, stays on the paper, help message, signed follow-ups, report button, daily limits in the database, budget messages. To switch on: `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, migrations `202612240001` and `202612280002` (approved and applied to the live project Dec 28), tried on Preview with a real key (Dec 29: passed), then Production. Fixes from that test (stray Markdown marks, the counter after the daily limit, summaries saying the student shared the paper) are in their own PR
  - To remove a bad shared summary: Supabase → Table Editor → `paper_summaries` → find the `paper_id` (the `W…` in the report's link) → delete the row

- [x] Papers search bar shows the typed words at once, then after a short pause completes them into a search (OpenAlex keywords) with up to two paper titles below (OpenAlex autocomplete, free, its own limit)

- [x] Profile preprint (`/profile`): fill-in-the-blank paper saved on this device, Publish with the Earth launch, PDF download, LaTeX copy. Share links are on (`202612220001`).
- [x] Personal share links (`/@name`, chosen by the student, only while sharing is on); migration `202612240002` applied to the live project Dec 24 with his approval
  - [ ] Limit on guessing names: in code; to finish, add `SUPABASE_SERVICE_ROLE_KEY` in Vercel, deploy, then apply `202612240003` (needs his OK)
- [ ] After launch: professor accounts can view profiles of interested students

## Cross-cutting
- [x] Local-first progress and preferences stores (this device only)
- [x] Home deciphers as the student searches, opens researcher profiles, copies a draft, publishes and signs in; words from their most used field, bold, revealed on the next visit to Home, each saying what unlocked it. Papers read count after 30 seconds on screen; terms explained in a paper show up first (needs the AI provider)
- [x] Routing: Research and "Explore research" go straight to `/dashboard`; login optional
- [x] Always-visible app pill + secondary Home/About/Research pill from the logo
- [x] Remove handwriting font everywhere
- [x] New logo (Dec 23): Map Arc mark top-left with no wordmark, white-on-blue favicon and app icons, black mark on exported PDF and LaTeX profiles; graduation-cap files removed
- [x] Export polish (Dec 23): PDF and LaTeX "Made with Scholarly" footer with a link and page numbers, no browser headers, photo borders hug the picture, roomier Keywords; tighter LaTeX with numbered schools and clear figure entries
- [x] Docs trimmed (old Phase 1 and migration notes removed, decisions in `docs/DECISIONS.md`) and a quick code cleanup pass
- [x] AI provider choice: Claude Haiku 5.5, for paper explanations (the Dashboard box is a paper search and uses no AI)

## Phase 2: Supabase, security, real tests
- [x] Next.js 16.3.3 → 16.5.3 for its security fixes (Dec 23)
- [x] University map pins and distances use real campus locations (IPEDS and Wikidata), not city centers (PR 39; pins not yet viewed on the live map)
- [ ] Read-only audit: schema, RLS, advisors, secrets, rate limits
- [ ] Migrations (need Jeremías's approval first; never run SQL on the live DB)
- [x] Account sync of research areas, note and profile draft (`student_saves`)
- [x] Email drafts to researchers are saved (account when signed in, browser when signed out), with a Saving…/Saved checkmark
- [x] Account sync of progress (`progress_events`, applied to the live project Dec 22 with his approval)
- [ ] New per-screen e2e specs against a disposable test account
- [ ] Gmail send scope check; Turnstile; Google OAuth branding

## Phase 3: Legal
- [ ] Terms of Service (drafted at /terms; waits on Fermin Branger's approval and an effective date)
- [ ] Privacy Policy (drafted at /privacy; same approval; covers the note, location geohash, local storage, minors)
- [x] Cookie notice (a section of the Privacy Policy; no banner, since only sign-in cookies are set)

## Speed and cleanup (Dec 31)
- [x] Review, then three workstreams (PRs 64, 65, 66): researcher search route split and server helpers shared; returning to a tab shows the last results with no new request (cleared on area or location change, sign-out, account switch); account library loads only when someone may be signed in; unused packages, files and one unused route removed
- [ ] After launch: merge the two database-client folders (`lib/supabase`, `src/utils/supabase`)
- [ ] Optional, low priority: fewer component redraws while typing drafts and notes

## Later
- [x] Home scroll sections: story and five self-playing demos (Dec 28). His revisions (Dec 28): continuous faded background, frosted nav on scroll, two-column story with research-habit captions (wording awaits his OK), map colors, no pretend share link. Reviewed with the pr-review skill (Dec 28): reduced-motion, phone and short-screen fixes. Open: "guides to writing" emails (first one built, see Guides)
- [x] His iPad test (Dec 29): Home no longer moves or re-places words when the browser toolbar slides away; turning the tablet resizes it; figures fade in; the title block is in the second column on two-column screens. Tested by simulation only, awaiting his check on the iPad
- [ ] Paywalled-paper sources (discuss first)

- [x] Email tracker (Dec 31, his yes to the mockup): "Your emails" pill on the Dashboard with a follow-up count (7 days, one follow-up), pop-out list with status and Remove, "Did you send it?" after Open in Gmail or Copy draft, follow-up composer, note on the profile. Saved with the account's research row (no migration). A line in the Privacy Policy
  - [x] Follow-up reminder emails (Dec 31, his yes, names included): off until ticked in "Your emails"; daily cron at 20:00 UTC, one email per student, once per researcher, cap 50; stop link. Privacy line
    - [ ] His steps: run migration 202612310001; `RESEND_API_KEY` in Vercel Production (same key as error alerts). Sends only from the live site; never tried with real Resend
    - [ ] After the migration: consider adding the two tables to the nightly backup (left out so a backup can't fail before they exist)
- [x] Every email shares one Scholarly design (`src/lib/email/`): banner, drawing, "Hey!" title (no student name), one blue button
- [ ] His step at launch (pictures load only from the live site): paste `supabase/templates/confirm-signup.html` and `reset-password.html` into Supabase → Authentication → Emails → Templates, with the subjects in `src/lib/email/account.ts`

## Safety net
- [x] Nightly backup (Dec 29): locked copy of accounts and saved work in a private store, none kept longer than 7 days; error alert emails. Reviewed: restore tried end to end on a local database
  - [ ] His steps: backup keys and `BACKUP_PUBLIC_KEY`, `RESEND_API_KEY` (Production), limit `BLOB_READ_WRITE_TOKEN` to Production, run the job once and open that copy (`docs/backups.md`)

## Before launch (reminder from Jeremías)
- [ ] Look into a web lookup for researcher photos and personal websites (profiles show initials + ORCID/OpenAlex link until then; photos need usage rights)
- [ ] At go-live, fill in the effective date (`effective` in `src/features/legal/facts.ts` covers both pages), after Fermin Branger approves them

### For Fermin Branger and a Florida lawyer
- [ ] Fermin reads and agrees to both pages as the only named operator
- [ ] Fermin (an adult) owns the accounts: domain, Vercel, Supabase, MapTiler, Resend, Google Cloud, Cloudflare, mailbox. Read each service's age and contract rules
- [ ] Ask about an LLC and insurance (liability is personal today, and a minor may be able to cancel the Terms)
- [ ] Check the Vercel plan allows this use (the free plan is for personal, non-commercial use)
- [ ] Register a DMCA agent with the U.S. Copyright Office and set a repeat-infringer rule (the site already shows paper copies and student pictures)
- [ ] Europe and UK (launch is not U.S.-only): whether an EU and a UK representative are needed; transfer safeguards with each provider (the Privacy Policy does not name them yet); consent age (up to 16 in some countries, and a ticked box is weak proof of a parent's consent); UK Children's Code and Online Safety Act; telling European researchers that they are listed
- [ ] Check state laws on minors before adding feeds, likes, messaging or notifications (public social platform plans)

### Written procedures
- [ ] Safety and abuse reports: they reach Jeremías first. Agree when and how Fermin is told the same day, and what goes to police, the NCMEC CyberTipline or a child abuse hotline
- [ ] A child under 13 is found: remove the account and its data
- [ ] Data breach: who is told and by when (Florida law has a 30-day limit)
- [ ] Copyright and "this is wrong about me" requests: who answers, how fast, and a list of researchers who asked to be removed
- [ ] Privacy requests (copy, correct, delete): how to check who is asking; reply within one month

### Guides (Dec 30)
- [x] /guides and the first guide, "How to email a professor about research" (PR 55): handout layout, sidenotes, ruled table, references, Article markup, sitemap, footer "Guides" link and a link from the email writing guide. Later guides only when Jeremías says. Reviewed with the pr-review skill (Dec 30): its spec now runs, the rule stagger works, an unsupported citation is gone.
- [x] Count clicks on the guide's "Find a researcher" buttons without identifying anyone (his yes, small database counter; follow-up PR): table `guide_clicks` via migration 202612300001 (NOT applied; he runs it), `/api/guides/click`, a line in the Privacy Policy. Abstract has his last line back; arrival animations added
- [x] Guide 2, "How to read a research paper for the first time" (Dec 30, own PR): his voice-call words arranged as a handout (figures: skip on a first read, then come back; lambda kept to "lambda means dark energy"; no walk-through of a real paper, his choice); one source, Carey et al. 2020 (PLOS Comput Biol), cited only for what it says and noting it advises unpacking figures; buttons lead to Papers and are counted like guide 1. No hours-per-paper, no AI-was-wrong story (he gave none). His Apple Pencil annotation idea is a post-launch feature, not in the guide.
