// The one place that says what Scholarly's public address and description are, and which hosts search engines may index.

export const SITE_URL = 'https://bescholarly.org';
export const SITE_NAME = 'Scholarly';
export const SITE_TAGLINE = 'Where students become scholars';
// Real facts only (no counts, ratings or claims we can't back up).
// The headline search result: the words students actually search for (researchers near me, papers), kept under ~60 characters.
export const SITE_TITLE = `${SITE_NAME}: Find Researchers Near You and Read Their Papers`;
export const SITE_DESCRIPTION =
  'Scholarly helps high school students find researchers near them, read their papers, and email them. Search by topic and see who works nearby on a map.';

// Only the real domain is indexed. Preview and *.vercel.app addresses stay out of search results.
const INDEXABLE_HOSTS = new Set(['bescholarly.org', 'www.bescholarly.org']);

export function isIndexableHost(host: string | null | undefined): boolean {
  if (!host) return false;
  return INDEXABLE_HOSTS.has(host.toLowerCase().replace(/:\d+$/, ''));
}

// The pages that belong in the sitemap: public, the same for every visitor, and cheap to serve.
export const SITEMAP_PATHS = ['/', '/about', '/guides', '/guides/how-to-email-a-professor', '/guides/how-to-read-a-research-paper', '/privacy', '/terms'] as const;

// Builds the search and link-preview details for one public page (title, description, its own address, preview card).
export function publicPageMeta({ title, description, path }: { title: string; description: string; path: string }) {
  const card = { title: `${title} · ${SITE_NAME}`, description, images: ['/images/og.png'] };
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...card, type: 'website' as const, siteName: SITE_NAME, url: path, images: [{ url: '/images/og.png', width: 1200, height: 630, alt: 'Scholarly: where students become scholars' }] },
    twitter: { ...card, card: 'summary_large_image' as const },
  };
}
