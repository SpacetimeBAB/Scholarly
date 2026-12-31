// The universities inside a circle around a point, each with its distance.
import { distanceInKilometers } from './geohash';
import type { IndexedInstitution } from './institution-index';

export function institutionsWithin(index: IndexedInstitution[], origin: { latitude: number; longitude: number }, radiusKm: number) {
  return index
    .map((institution) => ({ institution, distanceKm: distanceInKilometers(origin, { latitude: institution.lat, longitude: institution.lng }) }))
    .filter(({ distanceKm }) => distanceKm <= radiusKm);
}
