// Builds researcher candidates from works, then checks each one's current affiliation.
import { fetchOpenAlex, OpenAlexError } from '../openalex/client';
import { isRemoved } from '../removed';
import { openAlexId, type IndexedInstitution } from './institution-index';
import { authorMergeKeys, interestKeywords, MATCH_SCORE_CONFIG, topicFilterForInterest, type InterestProfile, type RecommendationCandidate } from './matching';
import type { OpenAlexWork } from './works';

const MAX_AUTHORS = 100;
const MAX_AUTHORS_PER_WORK = 30;

type OpenAlexAuthor = {
  id?: string;
  display_name?: string;
  works_count?: number;
  cited_by_count?: number;
  last_known_institutions?: Array<{ id?: string }>;
  affiliations?: Array<{ institution?: { id?: string }; years?: number[] }>;
};

// One author as seen in the works, before their own record is looked up
export type AuthorInput = {
  authorName: string;
  authorIds: string[];
  institution: IndexedInstitution;
  topics: string[];
  recentWorks: number;
  interestHits: number;
};

export type AuthorRecords = { byId: Map<string, OpenAlexAuthor>; succeeded: boolean; calls: number };

/** The author records could not be read, so affiliations can't be checked. */
export class AuthorBatchError extends Error {}

// Picks which nearby institution an author belongs to
function institutionForAuthor(
  institutions: Array<{ id?: string; display_name?: string }>,
  selected: Map<string, IndexedInstitution>,
): IndexedInstitution | null {
  return institutions
    .map((institution) => selected.get(openAlexId(institution.id ?? '')))
    .filter((institution): institution is IndexedInstitution => Boolean(institution))
    .sort((first, second) => second.works_count - first.works_count)[0] ?? null;
}

// Counts how strongly one work matches what the student is interested in
function interestScorer(interest: InterestProfile) {
  const keywords = interestKeywords(interest);
  const topicFilter = topicFilterForInterest(interest);
  return (work: OpenAlexWork) => {
    const titlePhraseHit = Boolean(interest.customInterest && work.display_name?.toLowerCase().includes(interest.customInterest.toLowerCase()));
    const boost = titlePhraseHit ? MATCH_SCORE_CONFIG.titlePhraseBoost : 0;
    if (!topicFilter) {
      const workText = `${work.display_name ?? ''} ${(work.topics ?? []).map((topic) => topic.display_name ?? '').join(' ')}`.toLowerCase();
      return keywords.filter((keyword) => workText.includes(keyword.toLowerCase())).length + boost;
    }
    const topicMatches = (work.topics ?? []).some((topic) => {
      if (interest.resolvedTopicIds?.length) return interest.resolvedTopicIds.includes(topic.id?.split('/').at(-1) ?? '');
      const fieldId = topic.field?.id?.split('/').at(-1);
      const subfieldId = topic.subfield?.id?.split('/').at(-1);
      return Boolean((fieldId && topicFilter.includes(`field.id:${fieldId}`)) || (subfieldId && topicFilter.includes(`subfield.id:${subfieldId}`)));
    });
    return (topicMatches ? 1 : 0) + boost;
  };
}

// Collects the authors at the nearby universities, then joins one person listed under two records
export function authorsFromWorks(works: OpenAlexWork[], institutions: IndexedInstitution[], interest: InterestProfile): AuthorInput[] {
  const selected = new Map(institutions.map((institution) => [institution.id, institution]));
  const interestHitsFor = interestScorer(interest);
  const byRecord = new Map<string, AuthorInput>();
  for (const work of works) {
    if ((work.authorships ?? []).length > MAX_AUTHORS_PER_WORK) continue;
    const interestHits = interestHitsFor(work);
    for (const authorship of work.authorships ?? []) {
      const authorId = authorship.author?.id;
      const institution = institutionForAuthor(authorship.institutions ?? [], selected);
      if (!authorId || !institution) continue;
      const existing = byRecord.get(authorId);
      const topics = (work.topics ?? []).map((topic) => topic.display_name).filter((topic): topic is string => Boolean(topic));
      if (existing) {
        existing.recentWorks += 1;
        existing.interestHits += interestHits;
        existing.topics.push(...topics);
      } else {
        byRecord.set(authorId, { authorName: authorship.author?.display_name ?? 'Researcher', authorIds: [authorId], institution, topics, recentWorks: 1, interestHits });
      }
    }
  }

  const merged = new Map<string, AuthorInput>();
  const inputs = [...byRecord.values()];
  const mergeKeys = authorMergeKeys(inputs.map((input) => ({ name: input.authorName, institutionId: input.institution.id })));
  for (const [index, input] of inputs.entries()) {
    const existing = merged.get(mergeKeys[index]);
    if (existing) {
      existing.authorIds.push(...input.authorIds);
      existing.recentWorks += input.recentWorks;
      existing.interestHits += input.interestHits;
      existing.topics.push(...input.topics);
    } else {
      merged.set(mergeKeys[index], { ...input, authorIds: [...input.authorIds] });
    }
  }
  return [...merged.values()];
}

// Fetches the records of the busiest authors, used to check where each one works now
export async function fetchAuthorRecords(authors: AuthorInput[], allowFailure: boolean): Promise<AuthorRecords> {
  const ids = [...authors]
    .sort((first, second) => second.recentWorks - first.recentWorks)
    .slice(0, MAX_AUTHORS)
    .flatMap((author) => author.authorIds.map((id) => openAlexId(id)))
    .slice(0, MAX_AUTHORS);
  const byId = new Map<string, OpenAlexAuthor>();
  if (ids.length === 0) return { byId, succeeded: true, calls: 0 };
  try {
    const payload = await fetchOpenAlex<{ results?: OpenAlexAuthor[] }>('authors', 'authors', {
      filter: `id:${ids.join('|')}`,
      'per-page': String(MAX_AUTHORS),
      select: 'id,display_name,works_count,cited_by_count,last_known_institutions,affiliations',
    });
    for (const author of payload.results ?? []) {
      if (author.id) byId.set(openAlexId(author.id), author);
    }
  } catch (error) {
    if (error instanceof OpenAlexError && (error.kind === 'rate_limited' || error.kind === 'unauthorized')) throw error;
    if (!allowFailure) throw new AuthorBatchError();
    return { byId, succeeded: false, calls: 1 };
  }
  return { byId, succeeded: true, calls: 1 };
}

// Keeps the authors who have enough work and, when records could be read, still work at the matched university
export function toCandidates(authors: AuthorInput[], records: AuthorRecords, currentYear: number, interest: InterestProfile) {
  const candidates: RecommendationCandidate[] = [];
  const counts = { candidatesBeforeAffiliation: 0, droppedForAffiliation: 0, keptForAffiliation: 0, missingAuthorRecord: 0 };
  const affiliationCutoffYear = currentYear - MATCH_SCORE_CONFIG.affiliationMaxAgeYears;
  for (const input of authors) {
    if (input.authorIds.some((id) => isRemoved(id))) continue; // asked not to be shown
    const metrics = input.authorIds.map((id) => records.byId.get(openAlexId(id))).find(Boolean);
    if (records.succeeded && !metrics) {
      counts.missingAuthorRecord += 1;
      continue;
    }
    const totalWorks = metrics?.works_count ?? input.recentWorks;
    if (input.recentWorks < 1 || totalWorks < MATCH_SCORE_CONFIG.minimumWorks) continue;
    counts.candidatesBeforeAffiliation += 1;
    const institutionId = openAlexId(input.institution.id);
    const lastKnownHere = (metrics?.last_known_institutions ?? []).some((institution) => openAlexId(institution.id ?? '') === institutionId);
    const affiliations = metrics?.affiliations ?? [];
    const years = affiliations.find((affiliation) => openAlexId(affiliation.institution?.id ?? '') === institutionId)?.years;
    const affiliationLastSeenYear = years?.length ? Math.max(...years) : null;
    const anyDated = affiliations.some((affiliation) => (affiliation.years ?? []).length > 0);
    const accepted = !records.succeeded || (lastKnownHere
      && (!anyDated || (affiliationLastSeenYear !== null && affiliationLastSeenYear >= affiliationCutoffYear)));
    if (!accepted) {
      counts.droppedForAffiliation += 1;
      continue;
    }
    counts.keptForAffiliation += 1;
    const { id, name, lat, lng } = input.institution;
    candidates.push({
      id: openAlexId(input.authorIds[0]),
      name: metrics?.display_name ?? input.authorName,
      institution: { id, name, lat, lng },
      topics: Array.from(new Set(input.topics)).slice(0, 5),
      matchScore: 0,
      matchReasons: [],
      distanceKm: null,
      recentWorks: input.recentWorks,
      affiliationLastSeenYear,
      totalWorks,
      citedByCount: metrics?.cited_by_count ?? 0,
      interestHits: input.interestHits,
      interestProfile: interest,
    });
  }
  return { candidates, ...counts };
}
