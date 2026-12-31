// The "near me" requests: researchers (onboarding's location step, and the Dashboard outside the US) and projects.
import { callApi } from '../../lib/client/api';
import type { LocationSource as Source } from '../../lib/client/useLocationSearch';
import { coarseSource } from '../../lib/recommendations/geohash';
import type { NearbyProjects } from '../../lib/projects/nearby';
import type { NearbyPreprint } from '../../lib/projects/types';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import type { StoredLocation } from '../../storage/preferences';

export type { Source };
const RADIUS_KM = 100;

type Where = Source | { geohash: string };

// Posts one search for a location and area. A newly picked place (not a saved geohash) is saved to the account.
const post = <T,>(url: string, location: Where, topic: string, signal: AbortSignal, extra: object = {}) =>
  callApi<T>(url, 'Could not load nearby research.', { signal, body: { consent: true, topic, ...extra, ...coarseSource(location), persist: !('geohash' in location) } });

// Asks for researchers near one location for one research area.
export const fetchNear = (location: Where, topic: string, signal: AbortSignal) =>
  post<{ recommendations?: ResearcherSummary[]; location?: StoredLocation; partial?: boolean; unverified?: boolean }>('/api/recommendations', location, topic, signal, { radiusKm: RADIUS_KM });

// Asks for active research projects near one location. Outside the US it only says so.
export const fetchProjects = (location: Where, topic: string, signal: AbortSignal) =>
  post<Partial<NearbyProjects> & { location?: StoredLocation; outsideUs?: boolean; preprints?: NearbyPreprint[]; preprintsFailed?: boolean }>('/api/projects', location, topic, signal);
