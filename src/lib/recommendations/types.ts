export type Institution = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  city?: string;
  region?: string;
  country?: string;
};

export type ResearcherSummary = {
  id: string;
  name: string;
  institution: Institution;
  topics: string[];
  matchScore: number;
  matchReasons: string[];
  distanceKm: number | null;
  recentWorks: number;
};

export type ResearcherCandidate = ResearcherSummary & {
  totalWorks: number;
  citedByCount: number;
  interestHits: number;
};

export const RESEARCHER_LABEL = 'researchers';
