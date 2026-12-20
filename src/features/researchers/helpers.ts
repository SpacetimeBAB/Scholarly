// Pure helpers for the Researchers screen (kept free of React so unit specs can test them).
import type { ResearcherSummary } from '../../lib/recommendations/types';

export const MILES_PER_KM = 0.621371;
export const VERIFY_WINDOW_YEARS = 2; // an affiliation seen on a paper within this many years counts as "verified recently"

export type Publication = { id: string; title: string; year: number | null; venue: string | null; citedBy: number };

// Rounds a distance in kilometres to whole miles for display.
export const miles = (km: number | null): number | null => (km === null ? null : Math.round(km * MILES_PER_KM));

// "Verified recently": the researcher's affiliation with this university appears on a paper from the last two years.
export function verifiedRecently(lastSeenYear: number | null, now = new Date()): boolean {
  return lastSeenYear !== null && lastSeenYear >= now.getFullYear() - VERIFY_WINDOW_YEARS;
}

// Up to two initials from a name, used instead of a photo (photos need usage rights).
export function initials(name: string): string {
  const parts = name.replace(/\./g, ' ').split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const letters = parts.length === 1 ? [parts[0][0]] : [parts[0][0], parts[parts.length - 1][0]];
  return letters.join('').toUpperCase();
}

export type UniversityGroup = { id: string; name: string; lat: number; lng: number; researchers: ResearcherSummary[] };

// Groups researchers by university for the map pins; ranked order is kept inside each group.
export function groupByUniversity(researchers: ResearcherSummary[]): UniversityGroup[] {
  const groups = new Map<string, UniversityGroup>();
  for (const r of researchers) {
    const { id, name, lat, lng } = r.institution;
    const group = groups.get(id) ?? { id, name, lat, lng, researchers: [] };
    group.researchers.push(r);
    groups.set(id, group);
  }
  return [...groups.values()];
}

// Builds the "talking points" for an email draft from the researcher's real paper titles (no AI involved).
export function talkingPoints(publications: Publication[], max = 3): string[] {
  const seen = new Set<string>();
  const points: string[] = [];
  for (const p of publications) {
    const title = p.title.trim();
    if (!title || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    points.push(p.year ? `${title} (${p.year})` : title);
    if (points.length >= max) break;
  }
  return points;
}

// Draft storage: one note per researcher, kept in this browser only (never sent anywhere).
export const draftKey = (researcherId: string) => `scholarly.draft.${researcherId}`;
