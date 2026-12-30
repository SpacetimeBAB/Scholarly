// The "near me" requests: researchers (onboarding's location step, and the Dashboard outside the US) and projects.
import { coarseSource } from '../../lib/recommendations/geohash';
import { localReset } from '../../lib/resetTime';
import type { NearbyProjects } from '../../lib/projects/nearby';
import type { NearbyPreprint } from '../../lib/projects/types';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import type { StoredLocation } from '../../storage/preferences';

export type Source = { placeId: string } | { latitude: number; longitude: number };
const RADIUS_KM = 100;

type Where = Source | { geohash: string };

// Posts one search for a location and area. A newly picked place (not a saved geohash) is saved to the account.
async function post<T>(url: string, location: Where, topic: string, signal: AbortSignal, extra: object = {}) {
  const response = await fetch(url, { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ consent: true, topic, ...extra, ...coarseSource(location), persist: !('geohash' in location) }) });
  // A timeout or crash answers with a web page, not JSON.
  const data = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok || !data) throw new Error(localReset(data?.error ?? 'Could not load nearby research.'));
  return data;
}

// Asks for researchers near one location for one research area.
export const fetchNear = (location: Where, topic: string, signal: AbortSignal) =>
  post<{ recommendations?: ResearcherSummary[]; location?: StoredLocation }>('/api/recommendations', location, topic, signal, { radiusKm: RADIUS_KM });

// Asks for active research projects near one location. Outside the US it only says so.
export const fetchProjects = (location: Where, topic: string, signal: AbortSignal) =>
  post<Partial<NearbyProjects> & { location?: StoredLocation; outsideUs?: boolean; preprints?: NearbyPreprint[]; preprintsFailed?: boolean }>('/api/projects', location, topic, signal);
