export type InterestProfile = {
  presetSlug?: string | null;
  customInterest?: string | null;
};

export type RecommendationCandidate = {
  id: string;
  name: string;
  institution: string;
  latitude: number;
  longitude: number;
  sourceUrl: string;
  keywords: string[];
};

export type Recommendation = RecommendationCandidate & {
  distanceKm: number;
  matchScore: number;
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

export function scoreCandidate(candidate: RecommendationCandidate, profile: InterestProfile): number {
  const searchable = normalize([candidate.name, candidate.institution, ...candidate.keywords].join(' '));
  return keywordsForInterest(profile).reduce((score, keyword) => score + (searchable.includes(normalize(keyword)) ? 1 : 0), 0);
}

export function rankRecommendations(
  candidates: RecommendationCandidate[],
  profile: InterestProfile,
  user: { latitude: number; longitude: number },
  distanceInKilometers: (first: { latitude: number; longitude: number }, second: { latitude: number; longitude: number }) => number,
  radiusKm: number,
): Recommendation[] {
  return candidates
    .map((candidate) => ({
      ...candidate,
      distanceKm: distanceInKilometers(user, candidate),
      matchScore: scoreCandidate(candidate, profile),
    }))
    .filter((candidate) => candidate.matchScore > 0 && candidate.distanceKm <= radiusKm)
    .sort((first, second) => second.matchScore - first.matchScore || first.distanceKm - second.distanceKm);
}
