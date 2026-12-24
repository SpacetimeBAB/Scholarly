// The "researchers near me" request, shared by the Dashboard card and onboarding's location step.
import type { ResearcherSummary } from '../../lib/recommendations/types';
import type { StoredLocation } from '../../storage/preferences';

export type Source = { placeId: string } | { latitude: number; longitude: number };
const RADIUS_KM = 100;

// Asks the recommendations endpoint for researchers near one location for one research area.
export async function fetchNear(location: Source | { geohash: string }, topic: string, signal: AbortSignal) {
  const response = await fetch('/api/recommendations', { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ consent: true, radiusKm: RADIUS_KM, topic, ...location, persist: !('geohash' in location) }) }); // a newly picked place is saved to the account
  const data = await response.json() as { recommendations?: ResearcherSummary[]; location?: StoredLocation; error?: string };
  if (!response.ok) throw new Error(data.error ?? 'Could not load nearby research.');
  return data;
}
