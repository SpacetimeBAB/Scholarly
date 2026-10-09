import type { ResearcherCandidate, ResearcherSummary } from './types';

export type InterestProfile = {
  presetSlug?: string | null;
  customInterest?: string | null;
};

export type RecommendationCandidate = ResearcherCandidate & { interestProfile: InterestProfile };
export type Recommendation = ResearcherSummary;

export const MATCH_SCORE_CONFIG = {
  interest: 0.55,
  recency: 0.2,
  impact: 0.1,
  proximity: 0.15,
  minimumWorks: 5,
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
  };
}

export function rankRecommendations(
  candidates: RecommendationCandidate[],
  _profile: InterestProfile,
  user: { latitude: number; longitude: number },
  distanceInKilometers: (first: { latitude: number; longitude: number }, second: { latitude: number; longitude: number }) => number,
  radiusKm: number,
): Recommendation[] {
  return candidates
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
}
