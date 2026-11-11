import 'server-only';
import { unstable_cache } from 'next/cache';
import { getInstitutionIndex, openAlexId, type IndexedInstitution } from './institution-index';
import type { Institution, ResearcherSummary } from './types';
import { fetchOpenAlex } from '../openalex/client';

type OpenAlexAuthor = {
  id?: string;
  display_name?: string;
  topics?: Array<{ display_name?: string }>;
  last_known_institutions?: Array<{ id?: string; display_name?: string }>;
};

export type SavedResearcherRow = {
  researcher_id: string;
  name: string;
  institution_name: string;
  saved_at: string;
  researcher: ResearcherSummary | null;
  degraded?: boolean;
};

function institutionForAuthor(author: OpenAlexAuthor, index: Map<string, IndexedInstitution>): Institution | null {
  const match = (author.last_known_institutions ?? [])
    .map((institution) => index.get(openAlexId(institution.id ?? '')))
    .find(Boolean);
  if (!match) return null;
  return { id: match.id, name: match.name, lat: match.lat, lng: match.lng };
}

async function fetchSavedResearchers(ids: string[]): Promise<Record<string, ResearcherSummary>> {
  if (!ids.length) return {};
  const index = await getInstitutionIndex();
  const institutionIndex = new Map(index.map((institution) => [institution.id, institution]));
  const mapped: Record<string, ResearcherSummary> = {};
  for (let offset = 0; offset < ids.length; offset += 50) {
    const chunk = ids.slice(offset, offset + 50);
    const response = await fetchOpenAlex('authors', 'authors', {
      filter: `id:${chunk.join('|')}`,
      'per-page': String(Math.min(chunk.length, 50)),
      select: 'id,display_name,topics,last_known_institutions',
    }, { next: { revalidate: 86400 } });
    const payload = await response.json() as { results?: OpenAlexAuthor[] };
    for (const author of payload.results ?? []) {
      const id = openAlexId(author.id ?? '');
      const institution = institutionForAuthor(author, institutionIndex);
      if (!id || !institution) continue;
      mapped[id] = {
        id,
        name: author.display_name ?? 'Researcher',
        institution,
        topics: (author.topics ?? []).map((topic) => topic.display_name).filter((topic): topic is string => Boolean(topic)).slice(0, 5),
        matchScore: 0,
        matchReasons: [],
        distanceKm: null,
        recentWorks: 0,
        affiliationLastSeenYear: null,
      };
    }
  }
  return mapped;
}

export function getSavedResearchers(ids: string[]) {
  const normalizedIds = [...new Set(ids.map(openAlexId).filter(Boolean))].sort();
  return unstable_cache(
    () => fetchSavedResearchers(normalizedIds),
    ['saved-researchers-openalex', normalizedIds.join(',')],
    { revalidate: 86400 },
  )();
}
