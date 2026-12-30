// The list of free guides: one entry per page. Shown on /guides, in the sitemap and in each page's search details.
import { PUBLIC_PROFILE } from '../../lib/seo/public-profile';

export type GuideMeta = {
  slug: string;
  number: number;     // Guide No. 01, 02 ...
  topic: string;      // the one-or-two-word subject shown in the metadata row
  minutes: number;    // reading time, rounded (about 220 words a minute)
  title: string;      // the question a student types, in plain words
  answer: string;     // the short answer: also the page's search description
  abstract: string;   // the Abstract shown on the page: the short answer plus his one line on how it went
  published: string;  // ISO date
  updated: string;    // ISO date, changed only when the content really changes
  leadsTo: { href: string; label: string };
};

export const GUIDES: GuideMeta[] = [
  {
    slug: 'how-to-email-a-professor',
    number: 1,
    topic: 'Cold emailing',
    minutes: 6,
    title: 'How to email a professor about research when you’re in high school',
    answer: 'Cold emailing is worth doing even though most emails go unanswered. Tell a parent or teacher first, read something the professor wrote, say honestly who you are, and ask for one small thing.',
    abstract: 'Cold emailing is worth doing even though most emails go unanswered. Tell a parent or teacher first, read something the professor wrote, say honestly who you are, and ask for one small thing. Most of mine got no reply or a no, and I’m still glad I sent them.',
    published: '2026-12-30',
    updated: '2026-12-30',
    leadsTo: { href: '/researchers', label: 'Find a researcher near you' },
  },
];

// The author line on every guide: his name, linked to his profile only while that public page is switched on
export const GUIDE_AUTHOR = {
  name: PUBLIC_PROFILE.name,
  url: PUBLIC_PROFILE.indexed ? `/@${PUBLIC_PROFILE.handle}` : '/about',
};

// The buttons in a guide that lead into Scholarly, counted when clicked: after the steps, and at the very end
export const GUIDE_CLICK_TARGETS = ['steps', 'end'] as const;
export type GuideClickTarget = (typeof GUIDE_CLICK_TARGETS)[number];

export const guidePath = (slug: string) => `/guides/${slug}`;
export const formatDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
