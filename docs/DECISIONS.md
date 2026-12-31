# Decisions

Jeremías's product decisions that are not already in `DESIGN.md` (look), `PLAN.md` (checklist) or `SPEC.md` (contract).

## Onboarding (approved)
- Pick big fields, then subfields (at least one), then an optional "what excites you" note mapped to OpenAlex topics. Keep the copy short. Picking at least one area is required, signed in or not (a typed one counts); only the note can be skipped (Dec 22).
- The first time, a last step asks "Allow location for recommendations?": use my location, type a ZIP or city, or No thanks (skipped if a place is already known). The note question reads "Anything specific you're interested in?". Onboarding has no log in link; the welcome screen has it. The questions sit on the mist, not the Earth (Dec 24).
- Behavior (searches, saves, reads, emails) keeps refining the weights. Subfields fill the "Researching: ▾" menu, with one active area.
- The note is personal data (users may be minors): local or own-account only, and the Privacy page must say so.
- Mockup: https://claude.ai/artifact/BKMMtU7psA5GTokSCrXSUr
- Opens on any app page while no area is picked, including for people who skipped before. Home, About, login and share links stay open. After finishing, a signed-in student is invited to start their profile; "Not now" closes it (Dec 22).
- Before the first pick, signed-out students see "Step into research" with two cards: "New here?" / "Jump right in. No account needed." / "Get started", and "Already have an account?" / "Pick up where you left off." / "Log in" (approved Dec 24). The copy must not suggest that an account, or writing a paper, is needed to get in, or that only looking is possible without one.

## Home progress
- Progress follows the account to other devices (decided Dec 22).
- Words come from the most used field, starting with the onboarding pick.
- No word shows more than twice (48 at most). Nothing deciphers around the headline and button, and each word keeps a bar of space to each side and a row above and below. Small screens fit fewer words.
- The first time the founder's message unlocks (still 40 points and 60 days), the words gather where it appears (second column; bottom of the headline column on phones, or above the headline when the phone is too short to fit it under the button), then return; the message stays. Reduced motion: it just appears.
- Deciphered words are bold ink. Newly unlocked ones sharpen out of their bar with a short highlight on the next visit to Home (no motion for reduced-motion users). Hover, keyboard focus or tap says what unlocked a word. Nothing extra is stored on the account for this (decided Dec 22).
- Points (starting values, easy to change): sign in 6, publish 8, copied email draft 8 (up to 3), paper read 3, profile opened 2 (up to 10), search 1 (up to 10 research areas). The page is fully readable at 40. The same thing done twice counts once.

## "Anything on your mind?" and AI
- The Dashboard box is a real paper search by meaning, not an AI chat (Dec 22). Searching does not use any daily AI count.
- AI comes later as explanations of papers, with the 5 a day limit: on the Papers screen, including explaining text the student highlights (Dec 22). The provider is Claude Haiku 5.5, built but not switched on (Dec 23: "lets not connect it yet").
- Bring-your-own keys stay in the browser only, with a visible disclaimer. "Scholarly will never charge." The key box is off screen until AI exists.
- Results show 3 first, then "Show more", and paper links stay inside Scholarly (Dec 22).
- No hidden fallbacks (Dec 22): when OpenAlex is busy the student chooses to try again (countdown) or match words (less accurate). Neither runs until picked. Word results say so and are not cached; a search that returns nothing because of a refusal or failure doesn't count toward the daily limit.
- Search guards (starting values, easy to change): 30 new questions a day per account (15 signed out), answers cached in server memory for a day, preprints and retracted papers left out. Questions are not stored.

## Email
- In-app composer: send through the student's own Gmail sign-in, or keep a local draft.
- "Open in Gmail" (a new Gmail tab, filled in; the student presses Send there) and "Copy draft". Sending from inside Scholarly ("Send", with an "are you sure?" step) is built and stays off until Google approves it (`NEXT_PUBLIC_GMAIL_SEND`). When it is on, "Open in Gmail" stays beside it, for school accounts that block Send.
- The address is never saved. The subject saves with the draft.
- Gmail send scope is believed "sensitive", not "restricted": confirm against Google's scope table before launch.
- Redesign (his ask and approved mockup, Dec 28): as large as the reader over a slightly blurred page; To filled with the researcher's public address when known; a suggested subject; a guide beside the email (six steps, their paper titles, an invented example); "Attach my profile paper". No AI.
- The message starts empty (his change, Dec 28): a ready-made outline would lead to generic, spam-like emails. The guide and the read-only example show how; nothing puts them into the draft. Tapping a paper inserts only its title.
- Account to send (his yes, Dec 28): anyone can write a draft with the guide. Filling in the researcher's address, Copy draft, Open in Gmail and Send need an account that passed the age and Terms steps; the address lookup refuses everyone else.
- Gentle warning (his yes, Dec 28): when the message has 8 or more words in a row from the example, a line asks the student to put it in their own words. It never blocks copying or sending; greetings and thanks don't count.
- The guide follows the structure of a cold-email template a friend gave him. It is in our own words; nothing from the friend's email is used.
- The profile is never added silently (his rule, Dec 28): a visible sentence the student can edit, with their share link, or saying the PDF is attached. Gmail links can't carry files, so "Open in Gmail" reminds them to attach it.
- Claude's picks, easy to change: drafts saved while there was an outline still get a reminder about unfilled blanks; in-app Send is off while blanks or the PDF line remain; addresses come from their papers first, then NSF.
- A paper's address is used only if the paper is from the last 5 years (2021 or later in 2026), otherwise the box stays empty (his yes, Dec 28).
- The same five years apply to NSF grant records, by the grant's start date (PR review, Dec 28).

## Login (wireframe: `Scholarly 2.pdf`)
- Centered white card over a swaying Earth globe with paper icons flying off; Log in / Sign up toggle; "Join a web of scholars"; email and password; Google sign-in; Cloudflare Turnstile.
- Google OAuth verification is in progress on his side; Turnstile comes later. Show an honest "not configured" state until keys exist.
- "Forgot password?" was added beyond the wireframe (coordinator's call, Dec 22): a quiet link in Log in, easy to remove.
- Email links (confirm, reset) use Supabase's implicit flow so they open in any browser; `/auth/finish` completes them. Google stays PKCE. Supabase's allowed redirect URLs must cover `<site>/auth/callback`. A link this browser didn't ask for shows the email and asks before signing in; the new-password screen only opens within an hour of an email-link sign-in.
- `PaperLaunch` in `src/ui/earth/` is the shared "send a paper into space" animation.
- Login is only needed for AI, sync and personalization. Wait for his profile wireframe before building user profiles.

## Motion (his picks, Dec 23)
- Home: "students" turns into "scholars" in the tagline. Login: "scholars" softly appears in "Join a web of scholars". Each plays once per visit; reduced motion shows the finished word. Newly earned Home words and the founder's note wait for the Home one.
- Home loads like someone reading it (Dec 24): left to right by column (top to bottom on phones) in about a second, with the title, tagline and button settling from 5% large. The tagline's word turns only after the title is visible. Once per visit.
- While Home reads in, the pill nav is hidden, then drops in from the top (Dec 24). With no loading animation, or when it was already on screen (arriving from About or Research), it just stays.
- Researchers map: a line arcs from the student's area to the chosen researcher's university, ending in a ring. Choosing a researcher frames both ends (instead of zooming to the university alone). All pins stay blue.
- Not wanted: a colour per field, highlighted Home words, a shelf of read papers.

## Student profile
- The profile is a preprint the student fills in: "Aspiring [field] Researcher: [name] researches [goal]", education, abstract and keywords, skills/tools/projects, figures, references (classes and reading). Button: Publish, with the paper flying off the Earth.
- Each account on a browser has its own paper. A paper written signed out moves into an account only after the student says it's theirs (coordinator's call, Dec 22; not yet confirmed by Jeremías).
- Private by default. The student can download it, or create a share link to send to professors or post (LinkedIn). Professor accounts that see student profiles come later; do not build them yet.
- Share link safeguards (minors): off until created, `/p/` links are unguessable, can be turned off (deletes the server copy), not indexed, and publishing is blocked while the paper holds an email address or phone number.
- Personal links (Dec 24, his pick): `/@name`, chosen by the student, with a suggestion like `JeremiasB4821` filled in. Guessable, so the student is told that and not to use a birthday; it opens only while sharing is on. A used name is never given to anyone else; changing it (once every 30 days) stops the old `/@name` link. `/p/` links already sent keep working.

## Saving to the account
- A signed-in student's research areas, note and profile draft (with pictures) are saved to their account (`student_saves`, owner-only), and still kept in the browser (Dec 22, he approved the table).
- The coarse location (5-character geohash and place name) is also saved to the account when picked, and "Change" removes it (Dec 22).
- Email drafts to researchers are saved the same way: one per researcher, message text only (no address is ever typed or stored), deletable with Undo. Signed out they stay in the browser and are offered at sign-in ("Are these email drafts yours?"). The newest edit of a draft wins (coordinator's call, Dec 22, he left the choice to us).
- The composer shows a spinner, then a checkmark, at its bottom right. It saves to the account after 3 seconds without typing (at once on close, tab hide or sign out), and says "Saved" only once the account has it (his request, Dec 22).
- Any AI key stays in the browser only, one copy per account. The daily AI count is kept there too, and on the server for Scholarly’s own answers (Dec 28).
- The profile page is for signed-in students; signed-out visitors log in and come back. Share links stay public. Signed-out visitors can pick areas but get no profile invite (Dec 22).
- Signed-out areas move into an account that has none saved yet. A signed-out paper still asks "Is this paper yours?".
- Two different drafts: ask which to keep and back up the other on the device (coordinator's call, Dec 22; not yet confirmed by Jeremías). Areas changed in two places are combined.

## Nearby research (his, Dec 26)
- The Dashboard shows what is being researched nearby, from active grants, in place of the people list. Real grant titles for now; short easy lines come once Haiku is connected, cached so each is made once.
- Each row: grant title, then "University of Miami · Dr. Name · 19 mi" (the lead if several). Clicking opens a short project page in the researcher profile look: summary and goal, people (clickable), where.
- Little nearby: widen the distance and say so. Outside the US (no grant data): keep the nearby people list.
- Later, not now: professors claim projects and post what help they want.
- Added Dec 26 (his): when grants are few, at most 2 preprints that someone could actually contribute to; "Dr." is fine; the project page lists the publications the grant produced, readable in Scholarly, and has a button that shows the university on the map.
- Preprint rule (Claude's pick): fewer than 5 grants; screened servers only; last 12 months; a team of 10 or fewer with someone at a nearby university; no reviews or commentary; title matches first, then most cited, then newest.
- Starting values, easy to change (Claude's picks): 60, 120, then 300 miles until 5 are found; passing mentions, conferences, travel, training and equipment awards are left out; clearest match first, then closest.

## Researchers and Papers
- "Still at university": affiliation seen on a paper in the last 2 years, shown as a "verified recently" badge.
- Photos only where reuse rights are clear (for example Wikimedia Commons, with attribution), otherwise initials.
- Papers: in-app reader for open-access PDFs; paywalled papers show the abstract and a link. Sources for paywalled papers are a later discussion, including the legal risk. Do not start it.

## Papers reader
- Shelves are a YouTube-like grid of page previews made from each paper's real title and abstract (his ask, Dec 23). The Dashboard keeps three recommended reads and "See all in Papers".
- After trying it (his feedback, Dec 23): Papers has a Recommended / Foundational switch; recommendations follow interests, papers read, notes and profile keywords; a card says why only when there is something specific. The reader opens with notes beside it on desktop, a wider page on a tinted desk, zoom and full screen.
- Second round (his feedback, Dec 23): the Papers panel is full width with centred contents. A cover grows into the reader and Back shrinks it into the cover (`src/ui/morph.ts`, 320ms, fade only with reduced motion). Zoom is a magnifying glass bottom left; full screen is an icon beside the title. The notes panel grows out of its button. Highlighting shows a "Questions?" field to type into.
- PDFs are not stored: the server passes each one through to the browser, which may keep a temporary copy for a day. Some repositories refuse the server (PhilSci-Archive sends a "Request Rejected" page); the reader links out instead and does not pretend to be a browser.
- PDFs come only from the listed hosts in `src/lib/papers/reader.ts`; add a repository there when a real one is missing. A preprint server is listed only if a known organisation runs it, it screens papers before posting, and it serves the PDF from its own address (added Dec 26). Left out for now: OSF-based servers such as PsyArXiv (files come from a shared cloud storage host), SSRN, Authorea and viXra. Tried from a preview on Dec 26: Research Square, EarthArXiv, engrXiv and MPRA open inside the reader; ChemRxiv, TechRxiv, ESS Open Archive, Cryptology ePrint and Preprints.org turn our server away, so their papers link out.
- pdfjs-dist is the one new dependency: the browser's own PDF viewer can't report highlighted text.
- Notes are saved like email drafts (this device, or the account when signed in).
- Highlights (his ask, Dec 31): soft yellow, pale blue, soft green, soft rose, saved like notes. A new highlight that overlaps older ones joins them in the new color (Claude's pick).
- AI (his picks, Dec 23): Claude Haiku 5.5; summaries are saved by paper ID and shared by every student; follow-up questions reuse Claude's prompt cache; a student's own key stays an option. It stays off until `ANTHROPIC_API_KEY` is set on the server.
- Only Scholarly's own server saves a shared summary, from text it fetched itself, never from a browser or a student's key. Saving needs migration `202612240001` and `SUPABASE_SERVICE_ROLE_KEY`. A summary made from the abstract only because the full copy failed to download is not saved.
- With their own key, the browser talks to Anthropic directly; the key is never sent to Scholarly. A saved summary doesn't count against the 5 a day.
- Starting values, easy to change: the cache lasts 5 minutes after the last question; about 250,000 characters of a paper are read; the server counts the 5 a day in the database (Dec 28).
- Starting values, easy to change: a paper counts as read after 30 seconds on screen; a highlighted phrase of up to 4 words that gets explained can appear on Home.
- Recommendations follow the area being researched (his ask, Dec 24); other areas show only subtly. How: at most one paper connecting a heavily read other area (Claude's pick).
- A read or noted paper counts toward its own subject, not the one selected (his yes, Dec 26). One matching none of the student's subjects counts toward none (Claude's pick).
- Sci-Hub is not built in (recommended to him Dec 23; he has not replied yet).

## AI safeguards for students (his approved plan, Dec 28)
- The panel says it is AI and not a person; answers are labeled "AI answer". The AI only explains the paper and research around it.
- A student who writes that they're in danger sees a fixed help message (988, 741741, Childhelp, findahelpline.com). Nobody is alerted and nothing is stored.
- "Report this answer" emails help@bescholarly.org. No chats are saved and there is no second AI filter.
- 5 questions a day per student and 60 new answers a day for everyone, counted in the database. Without the count the AI stays closed.
- His pick: a student's own Anthropic key stays, although it skips the account check on the server, limits and logs.
- Plan: https://claude.ai/artifact/FmSMFnHTW6sgkSyg6fVG7u

## Assets and scope
- Logo (Dec 23): the Map Arc mark alone, with no wordmark. White on blue for the favicon and app icons, black and white in exported profiles.
- About (Dec 30) tells his own story; its pictures are in `public/images/about/`.
- Out of scope: professor accounts ("scientist LinkedIn").

## Age check and account deletion (his picks and approved plan, Dec 27)
- Accounts are 13+. Ask birth month and year, never a checkbox; keep only that they passed (`age_ok` on the account). Turning 13 counts once the birth month has ended.
- Email sign-up asks in the form. Google and existing accounts are asked once, with a "You entered … Is that right?" step.
- Under 13: delete any account, block retries in that browser for 24 hours, and say "Sorry, you can't have a Scholarly account."
- "Delete account" sits at the bottom of Profile: type "delete", then it happens at once and removes that account's copy in the browser. A used `/@name` stays reserved.
- "Change password" sits just above it (his ask, Dec 31) and asks for the current password, so an unlocked computer isn't enough. Google-only accounts are told there is no Scholarly password.

## After the privacy and terms review (his picks and approved plan, Dec 28)
- A required, unticked box at email sign-up and on the age question: "I agree to the Terms of Service. If I'm under 18, my parent or guardian says I can use Scholarly." Only the date is saved. The Privacy Policy is a notice, not agreed to.
- No parent email and no country question.
- Old and deleted `/@names` are kept only as scrambled codes.
- Deleting more than 10 minutes after signing in asks the student to sign in again first.
- No account needed to search, read, use the map, researcher pages or the writing guide. Emailing, sharing a profile and AI need a checked account (his pick, Dec 28), enforced by the server. A student's own AI key goes straight from the browser to Anthropic, so for that path the rule is only in the page.

## OpenAlex budget (his, Dec 29)
- No site-wide cap on question-box searches: they run until OpenAlex's budget for the day (free, then prepaid) is spent. Personal limits stay. The question box and the Papers search bar each allow 30 a day per account (signed out, 30 per network; the 130 for all signed-out visitors is shared by both).
- Reset times are shown in the student's own time.
- A grant's people are matched to profiles only when a name is clicked.

