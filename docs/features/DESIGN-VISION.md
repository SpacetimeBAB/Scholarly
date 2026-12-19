# Scholarly — Design Vision (from Jeremías's sketch plan)

Source: hand-drawn `Scholarly.pdf` (one page, 9 screens). This file is the transcription + interpretation.
Items marked **(?)** are open questions for the owner; see docs/PLAN.md.

## North star
One place to find research, find and **read** papers, get inspired, and find researchers — **without leaving the site**.
Link out to other websites only when unavoidable.

## Identity
- **Logo/favicon:** the view from behind a scholar in cap and gown, reading a book. Must stay legible at tiny favicon size (simplified variant for browser tab). Nav bar shows it top-left on app screens (small mortarboard icon).

## Navigation
- Pill-shaped top nav. Public: `Home · About · Research`. In-app: `Dashboard · Researchers · Papers` + a `Log in` pill top-right, logo top-left.
- Active item is a filled (blue/violet) pill highlight.
- On hover over the nav, the menu slides/rapidly shifts (the scrambled words "rapidly change" back to the initial hero bar). Confirmed: applies site-wide, also as the loading effect (text rapidly "deciphers" while content appears).

## 1. Home (hero)
- Concept: the page looks like a **scientific paper a student can't understand** — lines of scribbles/gibberish text, with only "Scholarly" (blue) and "Where students become scholars" readable.
- Footer line: "Join us to understand all of this jargon".
- Scroll/log-in/interaction effect: as the user logs in, sends emails, looks at papers, the words on the homescreen gradually become **decipherable** (random words become more relevant to their research field). Once a user has used the site enough, a message from the founder: *"You've learnt so much in this journey, us at Scholarly couldn't be prouder to be a stepping stone to such a future scientist."*
- Needs: per-user "progress" signal (events: login, emails composed, papers opened) stored locally when logged out and in the DB when logged in. Counts: account created, email sent via the app, several papers read. Founder message after sustained use (~2+ months with active usage).

## 2. About
- Founder section: avatar, "Hey, I'm Jeremías Branger, an aspiring physics researcher, & here is why I began Scholarly."
- Scroll down: past experiences and why each feature exists (local mailing, research scholarly (use of ISEF, etc.)). Photo: public/images/Jeremias-Branger.png. Story text: placeholders for now.

## 3. Dashboard / Research (login optional, recommended)
- **Not logged in:** everything saved on-device (localStorage). Personalized research field, professor contacts, etc. are only available when logged in (synced).
- Header: `Researching: <field>` with a dropdown arrow to **switch between multiple simultaneous research areas**.
- **"Anything on your mind?"** — AI chat box. Daily free limit; user can connect their own API key or subscription for unlimited use ("Scholarly will never charge"). Not locked to the site's own AI — usable like Google/Sora-style. Below it, recommended papers to read or questions to explore (3 lines).
- **Nearby research** card: researcher suggestions based on research interest + distance (e.g. 30 km). Possibly show *what they're working on currently* rather than just who they are. Example: "Using quantum computing to learn quantum gravity — 30 km, UCF Dr. Xxxx".

## 4. Researchers (people view)
- Left: list ordered by **best match to interest + distance combined as one score** (score shown, e.g. 12 km / 14). Search box at top of list.
- Right: selected researcher detail — name, university, picture if findable, website, current research (bulleted), published relevant papers (clicking leads to Papers tab, opens in-site).
- **Compose emails** to them, using suggestions drawn from their papers, all within Scholarly.
- People/Map **slider switch** top-right.

## 5. Researchers (map view)
- Left list + map (MapLibre). Click universities to see professors there; click professors to see distance to their universities.
- Need a way to verify the professor is **still at** that university (not merely affiliated in the past).

## 6. Papers
- `Looking for something specific?` search, then **Recommended foundational papers** (cards).
- Must open papers **inside the website** (in-site reader), not external links.

## Deferred (NOT this release)
- "Scientist LinkedIn": professors claim accounts, post what they need (students, updates, volunteers).