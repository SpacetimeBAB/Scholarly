// Fetches recent works from the nearby universities.
import { fetchOpenAlex } from '../openalex/client';
import type { IndexedInstitution } from './institution-index';
import { topicFilterForInterest, type InterestProfile } from './matching';

export type OpenAlexWork = {
  id?: string;
  display_name?: string;
  publication_year?: number | null;
  cited_by_count?: number;
  topics?: Array<{
    id?: string;
    display_name?: string;
    field?: { id?: string };
    subfield?: { id?: string };
  }>;
  authorships?: Array<{
    author?: { display_name?: string; id?: string; works_count?: number; cited_by_count?: number };
    institutions?: Array<{
      id?: string;
      display_name?: string;
    }>;
  }>;
};

// Two pages of 100, asked for together: it saves a round trip, and page 2 is just empty when page 1 held everything.
export async function fetchWorks(query: string, institutions: IndexedInstitution[], currentYear: number, interest: InterestProfile): Promise<OpenAlexWork[]> {
  const topicFilter = topicFilterForInterest(interest);
  const filterParts = [
    `institutions.id:${institutions.map((institution) => institution.id).join('|')}`,
    `from_publication_date:${currentYear - 5}-01-01`,
  ];
  if (topicFilter) filterParts.push(topicFilter);
  const getPage = async (page: number) => (await fetchOpenAlex<{ results?: OpenAlexWork[] }>('works', 'works', {
    ...(topicFilter ? {} : { search: query }),
    'per-page': '100',
    page: String(page),
    select: 'id,display_name,publication_year,topics,authorships',
    filter: filterParts.join(','),
  })).results ?? [];
  return (await Promise.all([getPage(1), getPage(2)])).flat();
}
