// Lists the public pages for search engines. Students' profiles, researcher pages and app screens are left out on purpose.
import type { MetadataRoute } from 'next';
import { SITEMAP_PATHS, SITE_URL } from '../lib/seo/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return SITEMAP_PATHS.map((path) => ({ url: `${SITE_URL}${path === '/' ? '' : path}` }));
}
