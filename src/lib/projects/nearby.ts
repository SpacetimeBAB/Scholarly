import 'server-only';
import { findUsPlace, usStatesWithin } from '../places';
import { distanceInKilometers } from '../recommendations/geohash';
import { resolveZip } from '../recommendations/location';
import { grantsInState, type ListedGrant } from './sources';
import { ENOUGH, RADIUS_STEPS_MILES } from './steps';
import type { ProjectSource, ProjectSummary } from './types';

const MOST_RETURNED = 20;
const STATES_AT_ONCE = 4;
const KM_PER_MILE = 1.609344;
const SOURCES: ProjectSource[] = ['NSF', 'NIH'];

type Point = { latitude: number; longitude: number };

// Where a grant is: the database's own coordinates, else its ZIP code, else its city
export function grantPoint(grant: { latitude: number | null; longitude: number | null; zip: string; city: string; state: string }): Point | null {
  if (grant.latitude !== null && grant.longitude !== null) return { latitude: grant.latitude, longitude: grant.longitude };
  return resolveZip(grant.zip) ?? findUsPlace(grant.city, grant.state);
}

export type NearbyProjects = {
  projects: ProjectSummary[];
  radiusMiles: number; // how far the list reaches
  closeCount: number; // how many there were within the first, smallest distance
  missing: ProjectSource[]; // databases that could not be reached
};

// Fetches nearby research: active grants around the student, widening the distance when little is close
export async function findNearbyProjects(area: string, origin: Point): Promise<NearbyProjects> {
  const byState = new Map<string, ListedGrant[]>();
  const failed = new Set<ProjectSource>();
  let found: Array<ListedGrant & { distanceKm: number }> = [];
  let radiusMiles = RADIUS_STEPS_MILES[0];
  let closeCount = 0;
  let answered = false; // whether any database replied for any state

  for (const [step, miles] of RADIUS_STEPS_MILES.entries()) {
    const radiusKm = miles * KM_PER_MILE;
    const states = usStatesWithin(origin.latitude, origin.longitude, radiusKm);
    const wanted = states.filter((state) => !byState.has(state));
    for (let i = 0; i < wanted.length; i += STATES_AT_ONCE) {
      await Promise.all(wanted.slice(i, i + STATES_AT_ONCE).map(async (state) => {
        const results = await Promise.allSettled(SOURCES.map((source) => grantsInState(source, area, state)));
        results.forEach((result, n) => { if (result.status === 'rejected') failed.add(SOURCES[n]); else answered = true; });
        byState.set(state, results.flatMap((result) => (result.status === 'fulfilled' ? result.value : [])));
      }));
    }
    const inRange = states.flatMap((state) => byState.get(state) ?? []).flatMap((grant) => {
      const point = grantPoint(grant);
      const distanceKm = point ? distanceInKilometers(origin, point) : Infinity;
      return distanceKm <= radiusKm && grant.relevance > 0 ? [{ ...grant, distanceKm }] : []; // passing mentions are left out
    });
    // Clearest match first, then closest. A grant shared by several universities is listed once, at the nearest.
    const titles = new Set<string>();
    found = inRange
      .sort((a, b) => b.relevance - a.relevance || a.distanceKm - b.distanceKm)
      .filter((grant) => { const key = grant.title.toLowerCase(); return titles.has(key) ? false : Boolean(titles.add(key)); });
    radiusMiles = miles;
    if (step === 0) closeCount = found.length;
    // Stops when there is enough, or when nothing at all is answering.
    if (found.length >= ENOUGH || (!answered && failed.size === SOURCES.length)) break;
  }
  if (failed.size === SOURCES.length && found.length === 0) throw new Error('Grant data is temporarily unavailable.');

  return {
    projects: found.slice(0, MOST_RETURNED).map(({ id, source, title, institution, lead, distanceKm }) => ({ id, source, title, institution, lead, distanceKm })),
    radiusMiles,
    closeCount,
    missing: [...failed],
  };
}
