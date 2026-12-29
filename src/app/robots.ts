// Fetches the rules crawlers read at /robots.txt: allow only the real domain, keep personal and app pages out.
import { headers } from 'next/headers';
import type { MetadataRoute } from 'next';
import { SITE_URL, isIndexableHost } from '../lib/seo/site';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get('host');
  // Preview deployments and any other address: ask crawlers to stay away entirely.
  if (!isIndexableHost(host)) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    // /p/ and /@name links are NOT blocked here on purpose: a crawler has to fetch them to see their "noindex".
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/auth/', '/dashboard', '/researchers', '/papers', '/projects', '/profile', '/login'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
