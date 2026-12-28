// Pure helpers for the Researchers screen (kept free of React so unit specs can test them).
import type { ResearcherSummary } from '../../lib/recommendations/types';

export const MILES_PER_KM = 0.621371;
export const MIN_MILES = 20;
export const MAX_MILES = 300;
export const DEFAULT_MILES = 100;
export const PAGE_SIZE = 5; // researchers shown per "Show more" step
export const kmFromMiles = (mi: number) => Math.round(mi / MILES_PER_KM);
export const VERIFY_WINDOW_YEARS = 2; // an affiliation seen on a paper within this many years counts as "verified recently"

// Longest Gmail link we offer; longer ones risk being refused or cut off, so the student copies instead.
export const GMAIL_URL_MAX = 8000;

// Builds the link that opens a new Gmail message with the draft filled in (nothing is sent until the student presses Send there).
export function gmailComposeUrl({ to, subject, body }: { to: string; subject: string; body: string }): string {
  const fields = Object.entries({ to: to.trim(), su: subject, body }).filter(([, value]) => value);
  return `https://mail.google.com/mail/?view=cm&fs=1${fields.map(([key, value]) => `&${key}=${encodeURIComponent(value)}`).join('')}`;
}

export type Publication = { id: string; title: string; year: number | null; venue: string | null; citedBy: number; tags?: string[] };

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


// The outline of a circle around a point, for drawing the search radius on the map.
export function circleRing(latitude: number, longitude: number, radiusKm: number, steps = 64): [number, number][] {
  const dLat = radiusKm / 111.32;
  const dLng = dLat / Math.cos(latitude * Math.PI / 180);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((i % steps) / steps) * Math.PI * 2;
    return [longitude + Math.cos(angle) * dLng, latitude + Math.sin(angle) * dLat];
  });
}

// Points of the curved line from the student's area to a university, bowing to the north. Coordinates are [lng, lat].
export function arcPoints(from: [number, number], to: [number, number], steps = 64): [number, number][] {
  const up = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * (180 / Math.PI); // map (Mercator) height
  const down = (y: number) => (Math.atan(Math.exp((y * Math.PI) / 180)) * 360) / Math.PI - 90;
  const x0 = from[0];
  const x1 = from[0] + ((((to[0] - from[0]) % 360) + 540) % 360) - 180; // the short way round
  const y0 = up(from[1]);
  const y1 = up(to[1]);
  const side = x1 >= x0 ? 1 : -1;
  const cx = (x0 + x1) / 2 - side * (y1 - y0) * 0.22;
  const cy = (y0 + y1) / 2 + Math.abs(x1 - x0) * 0.22;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const a = (1 - t) ** 2;
    const b = 2 * (1 - t) * t;
    return [a * x0 + b * cx + t * t * x1, down(a * y0 + b * cy + t * t * y1)];
  });
}

// The one place that decides a profile's photo and "current research". Claimed professor accounts (after launch)
// will override these here; until then there is no photo and the research comes from OpenAlex topics.
export function profileContent(researcher: ResearcherSummary): { photoUrl: string | null; currentResearch: string[] } {
  return { photoUrl: null, currentResearch: researcher.topics };
}

const FILLER = new Set(['and', 'the', 'for', 'science', 'sciences', 'studies']);

// True when every meaningful word of the research area appears in the paper's title or topic tags.
export function touchesArea(paper: Publication, area: string): boolean {
  const words = area.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !FILLER.has(w));
  const text = [paper.title, ...(paper.tags ?? [])].join(' ').toLowerCase();
  return words.length > 0 && words.every((w) => new RegExp(`\\b${w}(e?s)?\\b`).test(text));
}

// Whether the "tiles could not be loaded" warning should show after a round of tile requests:
// a round where anything arrived means the map works, a round where several tiles failed and none arrived means it does not.
// A single failure alone changes nothing: a small pan or zoom can ask for just one tile.
export function tileWarning(showing: boolean, arrived: number, failed: number): boolean {
  if (arrived > 0) return false;
  return failed > 1 || showing;
}
