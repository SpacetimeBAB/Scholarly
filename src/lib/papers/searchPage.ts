// Fetches one page of the Papers search bar's results and keeps a small copy of it for a day.
import { unstable_cache } from 'next/cache';
import { fetchOpenAlex } from '../openalex/client';
import { WORK_SELECT, type Work } from './mapper';
import { PAPERS_CONFIG } from './ranking';

// A paper can list 100 authors, which pushes a page past the 2 MB Next.js will cache. Only the first 3 are shown,
// so the rest are dropped before the page is kept; otherwise showing it again would cost a new, uncounted search.
export const slimWorks = (works: Work[]): Work[] => works.map((work) => ({ ...work, authorships: work.authorships?.slice(0, 3) }));

export const searchPage = unstable_cache(async (query: string, page: number): Promise<{ works: Work[]; count: number }> => {
  const response = await fetchOpenAlex('works', 'works', {
    search: query,
    'per-page': String(PAPERS_CONFIG.poolSize),
    page: String(page),
    select: WORK_SELECT,
  }, { cache: 'no-store' });
  const data = await response.json() as { results?: Work[]; meta?: { count?: number } };
  return { works: slimWorks(data.results ?? []), count: data.meta?.count ?? 0 };
}, ['papers-search-v1'], { revalidate: 86400 });
