// The page a personal link opens (/@name): the same read-only paper as a /p/ link, while sharing is on.
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { isHandle } from '../../features/profile/handle';
import { allowNameTry, fetchPaperByName } from '../../features/profile/handleLookup';
import { cleanShared } from '../../features/profile/shared';
import SharedPaper, { SHARED_METADATA } from '../../features/profile/SharedPaper';
import { PUBLIC_PROFILE, isPublicProfile } from '../../lib/seo/public-profile';
import { SITE_NAME, SITE_URL } from '../../lib/seo/site';

const nameOf = async (params: Promise<{ handle: string }>) => (await params).handle.replace(/^%40/i, '@').slice(1);

// Reads the paper once per visit, so what search engines are told always matches what the page shows
const readPaper = cache(fetchPaperByName);

// Whether there is a paper to show: published, shared, and passing the same checks SharedPaper makes
const isShown = (data: unknown) => Boolean(data) && !('problem' in cleanShared(data));

// Hidden from search engines, except the founder's own page, and only while his paper is published with sharing on
export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const handle = await nameOf(params);
  if (!isPublicProfile(handle) || !isShown((await readPaper(PUBLIC_PROFILE.handle)).data)) return SHARED_METADATA;
  const path = `/@${PUBLIC_PROFILE.handle}`;
  const card = { title: PUBLIC_PROFILE.title, description: PUBLIC_PROFILE.description };
  return {
    ...card,
    alternates: { canonical: path },
    robots: { index: true, follow: true },
    openGraph: { ...card, type: 'profile', siteName: SITE_NAME, url: path, images: [{ url: '/images/og.png', width: 1200, height: 630, alt: 'Scholarly: where students become scholars' }] },
    twitter: { ...card, card: 'summary_large_image', images: ['/images/og.png'] },
  };
}

// What the founder's page tells search engines about itself (schema.org): only the name and what he says on About
function FounderJsonLd() {
  const graph = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: `${SITE_URL}/@${PUBLIC_PROFILE.handle}`,
    mainEntity: { '@type': 'Person', name: PUBLIC_PROFILE.name, alternateName: PUBLIC_PROFILE.alternateName, description: PUBLIC_PROFILE.description, jobTitle: 'Founder of Scholarly', worksFor: { '@id': `${SITE_URL}/#organization` } },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, '\\u003c') }} />;
}

export default async function PersonalLinkPage({ params }: { params: Promise<{ handle: string }> }) {
  const raw = (await params).handle.replace(/^%40/i, '@'); // "@" may arrive encoded
  const handle = raw.slice(1);
  // Only addresses that start with @ are names; anything else is an ordinary missing page.
  if (!raw.startsWith('@') || !isHandle(handle)) notFound();
  // Slows down anyone trying one name after another
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!allowNameTry(ip)) return <SharedPaper data={null} failed={false} limited />;
  const { data, failed } = await readPaper(isPublicProfile(handle) ? PUBLIC_PROFILE.handle : handle);
  return (
    <>
      {isPublicProfile(handle) && isShown(data) && <FounderJsonLd />}
      <SharedPaper data={data} failed={failed} />
    </>
  );
}
