// Fetches one shelf of papers from OpenAlex.
import { fetchOpenAlex } from '../openalex/client';
import { mapWork, WORK_SELECT, type Paper, type Work } from './mapper';

// `sort` is most cited unless a search asks for best match.
export async function shelf(filter: string, sort = 'cited_by_count:desc'): Promise<Paper[]> {
  const data = await fetchOpenAlex<{ results?: Work[] }>('works', 'works', {
    filter: `${filter},is_retracted:false,has_abstract:true,language:en`,
    sort,
    'per-page': '8',
    select: WORK_SELECT,
  }, { next: { revalidate: 604800 } });
  return (data.results ?? []).map((work) => mapWork(work, 0, 500)); // previews only need the start
}
