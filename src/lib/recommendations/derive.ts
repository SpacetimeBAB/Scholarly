// Finds the researcher candidates for a batch of universities, cached for a day.
import { unstable_cache } from 'next/cache';
import { REMOVED_RESEARCHERS } from '../removed';
import { AuthorBatchError, authorsFromWorks, fetchAuthorRecords, toCandidates } from './candidates';
import type { IndexedInstitution } from './institution-index';
import { MATCH_SCORE_CONFIG, type InterestProfile } from './matching';
import { fetchWorks } from './works';

export type DerivedRecommendations = ReturnType<typeof toCandidates> & {
  worksFetched: number;
  authors: number;
  authorBatchSucceeded: boolean;
  openAlexCalls: number;
  afterFilters: number;
  payloadBytes: number;
};

const inFlight = new Map<string, Promise<DerivedRecommendations>>();

// Works -> authors -> author records -> candidates
async function derive(query: string, institutions: IndexedInstitution[], currentYear: number, interest: InterestProfile, allowAuthorFailure = false): Promise<DerivedRecommendations> {
  const works = await fetchWorks(query, institutions, currentYear, interest);
  const authors = authorsFromWorks(works, institutions, interest);
  const records = await fetchAuthorRecords(authors, allowAuthorFailure);
  const found = toCandidates(authors, records, currentYear, interest);
  return {
    ...found,
    worksFetched: works.length,
    authors: authors.length,
    authorBatchSucceeded: records.succeeded,
    openAlexCalls: 2 + records.calls, // two pages of works, then the author records
    afterFilters: found.candidates.length,
    // Only the local debug report reads this; measuring it means re-serialising megabytes.
    payloadBytes: process.env.NODE_ENV === 'production' ? 0 : Buffer.byteLength(JSON.stringify({ results: works }), 'utf8'),
  };
}

// Shares one cached answer, and one in-flight request, between callers asking the same thing
function deriveCached(query: string, institutions: IndexedInstitution[], currentYear: number, interest: InterestProfile) {
  const cacheKey = `${MATCH_SCORE_CONFIG.algorithmVersion}|${query}|${institutions.map((institution) => institution.id).join(',')}|${currentYear}|${interest.presetSlug ?? ''}|${interest.customInterest ?? ''}|${interest.resolvedTopicIds?.join(',') ?? ''}|${[...REMOVED_RESEARCHERS].join(',')}`;
  const existing = inFlight.get(cacheKey);
  if (existing) return existing;
  const cached = unstable_cache(
    () => derive(query, institutions, currentYear, interest),
    ['openalex-derived-recommendations', MATCH_SCORE_CONFIG.algorithmVersion, cacheKey],
    { revalidate: 86400 },
  );
  const promise = cached().finally(() => inFlight.delete(cacheKey));
  inFlight.set(cacheKey, promise);
  return promise;
}

// Loads one batch; if only the affiliation check fails it retries without it (never cached).
export async function loadCandidates(query: string, institutions: IndexedInstitution[], currentYear: number, interest: InterestProfile) {
  try {
    return await deriveCached(query, institutions, currentYear, interest);
  } catch (error) {
    if (!(error instanceof AuthorBatchError)) throw error;
    return derive(query, institutions, currentYear, interest, true);
  }
}
