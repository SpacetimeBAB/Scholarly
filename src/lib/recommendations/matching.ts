import type { ResearcherCandidate, ResearcherSummary } from './types';

export type InterestProfile = {
  presetSlug?: string | null;
  customInterest?: string | null;
  resolvedTopicIds?: string[];
};

export type RecommendationCandidate = ResearcherCandidate & { interestProfile: InterestProfile };
export type Recommendation = ResearcherSummary;

export const MATCH_SCORE_CONFIG = {
  algorithmVersion: 'pass-5f',
  interest: 0.55,
  recency: 0.2,
  impact: 0.1,
  proximity: 0.15,
  minimumWorks: 5,
  maxInstitutionResults: 6,
  minimumRecentWorksTop10: 2,
  affiliationMaxAgeYears: 2,
  titlePhraseBoost: 0.25,
  topicResolutionMinRelevance: 0.5,
  maxResolvedTopics: 3,
};

export const PRESET_TOPIC_HIERARCHY: Record<string, { fieldIds: string[]; subfieldIds: string[] }> = {
  biomedicine: { fieldIds: ['27'], subfieldIds: [] },
  'ai-ml': { fieldIds: ['17'], subfieldIds: ['1702'] },
  'climate-science': { fieldIds: ['23'], subfieldIds: ['2306'] },
  physics: { fieldIds: ['31'], subfieldIds: [] },
  'computer-science': { fieldIds: ['17'], subfieldIds: [] },
  neuroscience: { fieldIds: ['28'], subfieldIds: [] },
  'social-sciences': { fieldIds: ['33'], subfieldIds: [] },
  engineering: { fieldIds: ['22'], subfieldIds: [] },
};

const PRESET_KEYWORDS: Record<string, string[]> = {
  biomedicine: ['biology', 'medicine', 'biomedical', 'health', 'clinical'],
  'ai-ml': ['artificial intelligence', 'machine learning', 'ai', 'ml', 'neural'],
  'climate-science': ['climate', 'environment', 'atmospheric', 'sustainability'],
  physics: ['physics', 'cosmology', 'particle', 'quantum', 'astrophysics'],
  'computer-science': ['computer science', 'software', 'systems', 'computing'],
  neuroscience: ['neuroscience', 'brain', 'cognitive', 'neural'],
  'social-sciences': ['social science', 'sociology', 'economics', 'psychology'],
  engineering: ['engineering', 'robotics', 'materials', 'electrical', 'mechanical'],
};

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();

export function keywordsForInterest(profile: InterestProfile): string[] {
  const presetKeywords = profile.presetSlug ? PRESET_KEYWORDS[profile.presetSlug] ?? [] : [];
  const customKeywords = normalize(profile.customInterest ?? '').split(' ').filter((word) => word.length >= 3);
  return Array.from(new Set([...presetKeywords, ...customKeywords]));
}

export const interestKeywords = keywordsForInterest;

// Builds the OpenAlex topic filter. "Or" only works inside one filter (`key:A|B`); repeating the key is rejected.
export function topicFilterForInterest(profile: InterestProfile): string | null {
  if (profile.resolvedTopicIds?.length) return `primary_topic.id:${profile.resolvedTopicIds.join('|')}`;
  if (!profile.presetSlug) return null;
  const hierarchy = PRESET_TOPIC_HIERARCHY[profile.presetSlug];
  if (!hierarchy) return null;
  // A preset's subfields sit inside its fields, so the field filter alone already covers them.
  if (hierarchy.fieldIds.length) return `primary_topic.field.id:${hierarchy.fieldIds.join('|')}`;
  return `primary_topic.subfield.id:${hierarchy.subfieldIds.join('|')}`;
}

// Spots the same author listed twice at one university. Returns one key per author; equal keys are merged.
// Same last name and first initial is not enough: the first names must match, or one must be just an initial.
// An initial that could belong to two different first names ("W. Wang" beside "Wei" and "Wen") stays on its own.
// Letters from every alphabet count, so accented and non-Latin names are not mistaken for each other.
export function authorMergeKeys(authors: Array<{ name: string; institutionId: string }>): string[] {
  const parsed = authors.map(({ name, institutionId }) => {
    const parts = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
    const first = parts[0] ?? '';
    // A single Latin, Greek or Cyrillic letter is an initial; a single Chinese character is a whole name.
    return { bucket: `${institutionId}:${parts.at(-1) ?? ''}:${first[0] ?? ''}`, first, initialOnly: /^\p{Ll}$/u.test(first) };
  });
  const fullNames = new Map<string, Set<string>>();
  for (const { bucket, first, initialOnly } of parsed) {
    if (!initialOnly) fullNames.set(bucket, (fullNames.get(bucket) ?? new Set()).add(first));
  }
  return parsed.map(({ bucket, first, initialOnly }) => ((fullNames.get(bucket)?.size ?? 0) > 1 ? `${bucket}:${initialOnly ? '' : first}` : bucket));
}

export function normalizeTopic(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
}

export function scoreCandidate(candidate: RecommendationCandidate, radiusKm: number): ResearcherSummary {
  const keywords = keywordsForInterest(candidate.interestProfile);
  const interestScore = Math.min(candidate.interestHits / Math.max(keywords.length, 1), 1);
  const recencyScore = Math.min(candidate.recentWorks / 5, 1);
  const impactScore = Math.min(Math.log10(candidate.citedByCount + 1) / 4, 1);
  const proximityScore = candidate.distanceKm === null ? 0 : Math.max(0, 1 - candidate.distanceKm / radiusKm);
  const matchScore = MATCH_SCORE_CONFIG.interest * interestScore
    + MATCH_SCORE_CONFIG.recency * recencyScore
    + MATCH_SCORE_CONFIG.impact * impactScore
    + MATCH_SCORE_CONFIG.proximity * proximityScore;
  const matchReasons = [
    candidate.interestProfile.customInterest && candidate.interestHits > 0
      ? `${candidate.interestProfile.customInterest} topic match`
      : '',
    candidate.interestHits > 0 ? `${candidate.interestHits} matching interest keyword${candidate.interestHits === 1 ? '' : 's'}` : '',
    candidate.recentWorks > 0 ? `${candidate.recentWorks} recent matching work${candidate.recentWorks === 1 ? '' : 's'}` : '',
    candidate.distanceKm !== null ? `${Math.round(candidate.distanceKm)} km away` : '',
  ].filter(Boolean);

  return {
    id: candidate.id,
    name: candidate.name,
    institution: candidate.institution,
    topics: candidate.topics,
    matchScore,
    matchReasons,
    distanceKm: candidate.distanceKm,
    recentWorks: candidate.recentWorks,
    affiliationLastSeenYear: candidate.affiliationLastSeenYear,
  };
}

export function rankRecommendations(
  candidates: RecommendationCandidate[],
  _profile: InterestProfile,
  user: { latitude: number; longitude: number },
  distanceInKilometers: (first: { latitude: number; longitude: number }, second: { latitude: number; longitude: number }) => number,
  radiusKm: number,
): Recommendation[] {
  const ranked = candidates
    .map((candidate) => ({
      ...candidate,
      distanceKm: distanceInKilometers(user, { latitude: candidate.institution.lat, longitude: candidate.institution.lng }),
    }))
    .filter((candidate) => candidate.distanceKm !== null
      && candidate.distanceKm <= radiusKm
      && candidate.recentWorks >= 1
      && candidate.totalWorks >= MATCH_SCORE_CONFIG.minimumWorks)
    .map((candidate) => scoreCandidate(candidate, radiusKm))
    .sort((first, second) => second.matchScore - first.matchScore);

  const confident = ranked.filter((candidate) => candidate.recentWorks >= MATCH_SCORE_CONFIG.minimumRecentWorksTop10);
  const prioritized = confident.length >= 10
    ? [...confident, ...ranked.filter((candidate) => candidate.recentWorks < MATCH_SCORE_CONFIG.minimumRecentWorksTop10)]
    : ranked;
  const institutionCounts = new Map<string, number>();
  return prioritized.filter((candidate) => {
    const count = institutionCounts.get(candidate.institution.id) ?? 0;
    if (count >= MATCH_SCORE_CONFIG.maxInstitutionResults) return false;
    institutionCounts.set(candidate.institution.id, count + 1);
    return true;
  });
}
