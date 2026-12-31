import 'server-only';
import { fetchOpenAlex } from '../openalex/client';
import { getInstitutionIndex, openAlexId } from '../recommendations/institution-index';
import { institutionsWithin } from '../recommendations/nearby';
import { pickPreprints, type PreprintWork } from './map';
import { RADIUS_STEPS_MILES } from './steps';
import type { NearbyPreprint } from './types';

export const MOST_PREPRINTS = 2;
const MAX_AUTHORS = 10; // a bigger team is hard for a student to join
const MONTHS = 12;
const MOST_INSTITUTIONS = 50;
const KM_PER_MILE = 1.609344;
// Preprint servers that screen papers and open in the reader: arXiv, bioRxiv, medRxiv, Research Square, EarthArXiv, engrXiv, MPRA
const SERVERS = ['S4306400194', 'S4306402567', 'S3005729997', 'S4306525896', 'S4306402614', 'S4306401210', 'S4306400553'];

// Fetches up to two new preprints from universities near the student, widening the distance like the grant search
export async function findNearbyPreprints(area: string, origin: { latitude: number; longitude: number }): Promise<NearbyPreprint[]> {
  const since = new Date();
  since.setUTCMonth(since.getUTCMonth() - MONTHS);
  const index = await getInstitutionIndex();
  let asked = '';
  let found: NearbyPreprint[] = [];
  for (const miles of RADIUS_STEPS_MILES) {
    const nearby = institutionsWithin(index, origin, miles * KM_PER_MILE)
      .map(({ institution, distanceKm }) => ({ ...institution, distanceKm }))
      .sort((a, b) => b.works_count - a.works_count)
      .slice(0, MOST_INSTITUTIONS);
    const ids = nearby.map((institution) => institution.id).join('|');
    if (!ids || ids === asked) continue; // the same universities would give the same answer
    asked = ids;
    const reply = await fetchOpenAlex<{ results?: PreprintWork[] }>('works', 'works', {
      filter: [
        'type:preprint', `authorships.institutions.id:${ids}`, `primary_location.source.id:${SERVERS.join('|')}`,
        `from_publication_date:${since.toISOString().slice(0, 10)}`, `authors_count:<${MAX_AUTHORS + 1}`, `title_and_abstract.search:"${area}"`,
      ].join(','),
      sort: 'cited_by_count:desc',
      'per-page': '25',
      select: 'id,display_name,publication_date,cited_by_count,authorships',
    }, { next: { revalidate: 86400 } });
    const works = reply.results ?? [];
    found = pickPreprints(works, area, new Map(nearby.map((institution) => [openAlexId(institution.id), institution])), MOST_PREPRINTS);
    if (found.length >= MOST_PREPRINTS) break;
  }
  return found;
}
