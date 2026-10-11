## Dashboard extensions (the homepage spec above doesn't cover these)

Contrast rule: teal #3CAEA3 is for fills, the logo, and decorative accents only. Teal text, links, active-state text and focus rings use --teal-ink #1F7A72.

Tokens (define once in globals.css; never hard-code hex elsewhere):
--navy #19314B; --slate #3B526B; --teal #3CAEA3; --teal-ink #1F7A72; --cream #F5F4F0; --surface #FFFFFF; --line rgba(25,49,75,0.12); --error #B3382C;
--radius-btn 6px; --radius-card 12px; --shadow-float 0 10px 25px -5px rgba(25,49,75,0.08); spacing on an 8px grid.

Page background: cream plus the SVG noise overlay as ONE shared class on the layout root (static data-URI, opacity 0.05-0.08, pointer-events none, behind content, never on cards or the map).

Sidebar: transparent over cream, 1px --line right border, items 40px tall, 6px radius, slate text 16px/500. Hover: navy at 5% background. Active: navy text, teal at 12% background, 3px teal left bar.
Cards: white --surface, 1px --line border, --radius-card, no shadow at rest (--shadow-float only for popovers and modals).
Type: page titles 28px/700 navy; section labels 14px/600 slate; body 16px; small text 14px slate.
Inputs: white, 1px --line border, 6px radius, 44px tall. Focus: 2px --teal-ink ring with 2px offset.
Buttons: primary as specified above. Secondary: white, 1px --line border, navy text. No teal fills on hover.
States: success text --teal-ink, error text --error; loading uses skeleton blocks (navy at 6%), not spinners alone; empty states are one sentence plus one action.
Motion: 150ms ease on hover and focus only; honor prefers-reduced-motion.

Stay creative and modern with industry standards but always build off of these design choices