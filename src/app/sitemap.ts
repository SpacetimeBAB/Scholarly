// Lists the public pages for search engines. Students' profiles (except the founder's, if he has allowed it), researcher pages and app screens are left out on purpose.
import type { MetadataRoute } from 'next';
import { founderPaper } from '../features/about/founderPaper';
import { PUBLIC_PROFILE } from '../lib/seo/public-profile';
import { SITEMAP_PATHS, SITE_URL } from '../lib/seo/site';

// Built on each request, so turning sharing off takes the profile back out
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The founder's own profile is the one student page listed, and only while he has switched that on and his paper is shared
  const paths = [...SITEMAP_PATHS, ...(PUBLIC_PROFILE.indexed && (await founderPaper()) ? [`/@${PUBLIC_PROFILE.handle}`] : [])];
  return paths.map((path) => ({ url: `${SITE_URL}${path === '/' ? '' : path}` }));
}
