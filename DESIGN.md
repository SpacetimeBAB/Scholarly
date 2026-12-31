# DESIGN.md: locked design system (V2)

Source: Jeremías's sketches (`Scholarly 2.pdf`) and the finished Home screen. If this file and the code disagree, fix the code. Changing a value here needs Jeremías's approval. Tokens live in `src/styles/tokens.css`; never hard-code a value that has a token.

## Hard rules
1. **No fake or mock data.** Every list, number and name comes from a real source. When data is missing, loading or broken, show a real loading, empty or error state. No placeholder people, papers or counts.
2. **No dark mode.** One light theme only.
3. **No handwriting fonts anywhere.** (Caveat and `--font-hand` are removed.)
4. **Unified white panels with hairline dividers.** One surface split by `1px` hairlines, never stacks of bordered cards.
5. **Frosted glass only** on the floating pill navs and modals. The one exception is the onboarding mist (below). Nothing else is translucent or blurred.
6. Researchers are called "researchers" or "professors" by context. Never store emails or phone numbers, or show phone numbers; the only address shown is a researcher's public work address in the To box of the email composer (his yes, Dec 28). Photos only with usage rights, otherwise initials.
7. Keep users on the site: no outbound links unless necessary (https, `target="_blank" rel="noopener noreferrer"`).
8. Scramble animation only while something loads or a menu opens. Never when hovering between items.
9. Two more exceptions to rule 5, on public pages (his ask, Dec 28): the frosted strip behind the nav once the page scrolls, and Home's faint blurred background lines.

## Type
- **UI / body: Inter** (`--font-ui`). Sizes: 12 meta, 13 secondary, 14 controls, 15 body and nav, 16 inputs (never smaller, stops iOS zoom).
- **Editorial serif: Newsreader** (`--font-serif`). Headlines and panel headings: weight 500, line-height 1.05 to 1.1, colour `--cobalt`. Sizes: Home headline `clamp(34px, 2.9vw, 44px)`, onboarding title 28px, panel heading 20px.
- No third family.

## Colour
| Token | Hex | Use |
|---|---|---|
| `--page` | `#f7f7f8` | app background |
| `--panel` | `#ffffff` | panels, Home paper |
| `--ink` | `#141414` | main text |
| `--ink-soft` | `#5c5c66` | secondary text |
| `--hairline` | `rgba(20,20,20,.10)` | dividers, panel edges |
| `--highlight` | `#9aa0f7` | periwinkle: selected chips |
| `--highlight-soft` | `rgba(154,160,247,.28)` | hover wash |
| `--blue` | `#3052d6` | links, focus ring, Log in |
| `--cobalt` | `#2a4fb8` | headlines, primary buttons |
| `--cobalt-deep` | `#1f3478` | tagline, primary hover |
| `--select-tint` | `rgba(48,82,214,.08)` | selected list row (with a 3px `--cobalt` left bar) |
| `--redact` | `#dcdee4` | redaction bars, skeletons |
| `--error` | `#b3261e` | errors |
| `--mark-*-dot` | yellow `#f7e08a`, blue `#bcd7f5`, green `#bfe3c3`, rose `#f5c4cd` | paper highlight dots; the see-through fills are in `globals.css` (his ask, Dec 31) |
| `--globe-water` | `#e9eef8` | the Earth's sea (login, publish animation) |
| `--mist-blue` | `#b3d6f7` | onboarding mist (light sky blue, never purple) |
| `--globe-land` | `#43b95a` | the Earth's coastlines |
| `--glass` | `rgba(255,255,255,.72)` | pill nav glass (modals use .97 white with blur, so nothing behind shows through) |

## Spacing, radius, motion
- Spacing scale: `4 8 12 16 24 32 48` (`--space-1`..`--space-12`). Panel padding 24. Page gutter 20 (28 on Home).
- Radius: panels 20, pills 999, chips and buttons 999, inputs 12 (ask box 999).
- Easing `--ease-out` = `cubic-bezier(0.23, 1, 0.32, 1)`. Presses scale to 0.97 in 160ms. Home reads itself in once per visit (about 1s, column by column, top to bottom; the title, tagline and button start 5% large and settle; then the pill nav drops in from the top, 250ms). "scholars" arrives once per visit: on Home, after that, "students" turns into it; on the login card it softly appears (0.8s); the words before it are `--cobalt-deep`. On the map an arc draws (700ms) from your area to the chosen researcher's university; pins stay `--cobalt`. Menus and modals appear in 160 to 220ms from their origin (scale from 0.96). Nav highlight slide: 320ms `cubic-bezier(0.32, 0.72, 0, 1)`, transform and width only. Respect `prefers-reduced-motion`.
- **Onboarding mist** (`src/ui/mist/`, his ask Dec 24): behind the onboarding questions, soft white and light sky blue in three lit layers of cloud, drifting slowly, parting around the mouse (30 frames a second until the mouse moves). Phones, touch and reduced motion get a still frosted blur. The welcome screen keeps the Earth: "Get started" zooms into it (1.7s) and the sky gathers, so the questions are asked up in the clouds. When onboarding ends the student descends through them (3.2s; 1.4s still) onto the page, which grows into place from 82%. It starts once the page underneath (the Dashboard's lists, the papers or the researchers) has been ready for 0.9s, or after 8s. Reduced motion: fades only. Computers without graphics acceleration get the still blur too.
- Touch targets at least 40px tall (44 for primary actions).

## Pill nav rules
- One floating frosted pill, `--glass`, 1px hairline, 4px inner padding, centered at the top. Links: padding `8px 20px` (`8px 12px` under 640px), 15px, weight 500, `--ink-soft`, current is `--cobalt`.
- **One highlight (`--select-tint`, current label `--cobalt`) slides** between links without a page reload. Hover does not move it and never scrambles text.
- **Public pill:** Home / About / Research. Always visible on public pages.
- **App pill (target, Step 3):** Dashboard / Researchers / Papers, always visible at top center inside the app. The top-left logo (hover, focus or tap) slides out a second small pill, Home / About / Research with Research highlighted, beside the logo. It never hides or replaces the main pill. Words scramble once as it opens.
- Top-right pill: "Log in" or "Sign out", blue outline, 14px, weight 600.

## Buttons and controls
- **Primary:** cobalt fill, white text, 15px weight 500, pill, min-height 44 (40 inside panels), hover `--cobalt-deep`, disabled opacity .4.
- **Ghost:** transparent, `--ink-soft`, hover `--highlight-soft`.
- **Chip:** pill, hairline border, hover `--highlight-soft`, selected `--highlight` fill.
- **Link button:** `--blue`, underlined with 2px offset.
- Focus: `:focus-visible` only, 2px `--focus` outline, 2px offset.

## Logo
The Map Arc mark (`src/ui/MapArc.tsx`), 40px, `--blue`, top-left, with no text under or beside it and no box, circle, shadow or background. It is a button that opens the secondary pill. Its blue outline shows only on `:focus-visible`, never on click or page load. Favicon set lives in `public/images/favi/`: the mark in white on a `--blue` rounded square (thicker strokes at 16 and 32px; the Apple touch icon is full-bleed because iOS rounds it). Exported profiles (PDF and LaTeX) carry the mark in pure black.

## Layout
- Use the full page width as the sketches do; do not default to centering everything. Dashboard and app screens are one wide white panel under a "Researching: ▾" row.
- Home: one full-viewport redacted paper, 4 columns desktop, 2 tablet, 1 phone. The inline "Scholarly" block sits at about 45% of the viewport height at every size, and the tagline wraps instead of clipping. With 2 columns it is in the second one (his ask, Dec 29). On touch devices the screen height is held still while a browser toolbar slides away, and only a change of shape (turning the device) resizes Home (`--screen`, `useScreenHeight.ts`): size things on Home with `--screen`, never `dvh`.
- Home below the first screen (`src/features/home/story/`, Dec 28): the story (a sample paper deciphering as you scroll, pinned, never taking over the scroll), then five figures in order (Nearby research, Researchers and map, Papers and reader, Email drafts, Profile paper), words and demo side by side and alternating, stacked at 900px. Demos play once when 40% on screen, stop on any touch or focus, offer Stop/Replay, move only with transform and opacity, and show their finished state with reduced motion. They use saved real results and send no requests. Privacy and Terms sit at the very end. A second title in the same style, “So how does Scholarly turn a student into a scholar?”, sits between the story and Figure 1. Demos keep one height as they play. Each figure fades and rises 24px into view the first time it is scrolled to, words then demo (600ms, 120ms apart; none with reduced motion; his ask, Dec 29). No divider lines between the story and the figures or between figures (his ask, Dec 28): space and the background carry the page. His changes, Dec 28: the first screen's bars fade out at the bottom and faint, softly blurred redacted lines (`public/images/redacted-faint.svg`) continue behind the rest of the page; the story has its title centred over two columns (the sample paper card, and a large serif caption under its progress bars; caption above the card under 700px), a quiet scroll cue that goes once the scroll starts, and captions about real research habits; the saved-example notice appears once, on Figure 1; the Home map uses `--map-water`, `--map-land` and `--map-coast`; the Home map draws the same solid cobalt arc as the Researchers map (700ms, a stroke reveal, with the landing ring); a published example profile shows a disabled Share button, never a link.
- **Guides** (`src/features/guides/`, `/guides`, his ask Dec 30): a printed handout on the same faint blurred redacted lines as Home and About (his ask, Dec 30; a warm paper tone was tried and dropped). All reading in Newsreader at full ink, royal-blue serif titles and section titles, hairline rules, no cards, boxes or side bars. A metadata row between rules (Guide No., topic, date, reading time), author line, Abstract, numbered sections (§ 1, § 2), remarks as right-margin sidenotes (indented under their passage under 1020px), steps as a ruled table (a list of steps under 640px), citations as small superscripts [1] to a numbered References list. Motion: the header rules draw once on load and the title, author and abstract arrive one after another. Passages, headings and table rows fade in and rise 14px once as they scroll into view, a remark follows its paragraph a beat later sliding in from the margin, a hairline above each section is ruled in, and a clicked reference is marked like a highlighter pass. Once arrived, everything is fully dark and nothing dims or moves again. Reduced motion shows everything at once.
