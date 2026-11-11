import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { distanceInKilometers } from './recommendations/geohash';
import { resolveZip, type ResolvedLocation } from './recommendations/location';

export type Place = {
  id: string;
  name: string;
  state: string;
  latitude: number;
  longitude: number;
  landArea: number;
};

let placesPromise: Promise<Place[]> | null = null;

async function loadPlaces(): Promise<Place[]> {
  if (!placesPromise) {
    placesPromise = readFile(path.join(process.cwd(), 'data', 'places.json'), 'utf8')
      .then((contents) => JSON.parse(contents) as Place[]);
  }
  return placesPromise;
}

export const PLACE_SEARCH_CONFIG = {
  maxResults: 8,
  minQueryLength: 2,
  maxQueryLength: 60,
  prefixWeight: 2,
};

export async function getPlace(id: string): Promise<Place | null> {
  return (await loadPlaces()).find((place) => place.id === id) ?? null;
}

export async function searchPlaces(query: string): Promise<Array<{ id: string; label: string }>> {
  const normalized = query.trim().toLowerCase();
  const places = await loadPlaces();
  const results = places
    .filter((place) => `${place.name}, ${place.state}`.toLowerCase().includes(normalized))
    .sort((first, second) => {
      const firstPrefix = first.name.toLowerCase().startsWith(normalized) ? PLACE_SEARCH_CONFIG.prefixWeight : 0;
      const secondPrefix = second.name.toLowerCase().startsWith(normalized) ? PLACE_SEARCH_CONFIG.prefixWeight : 0;
      return secondPrefix - firstPrefix || second.landArea - first.landArea;
    })
    .slice(0, PLACE_SEARCH_CONFIG.maxResults);
  return results.map((place) => ({ id: place.id, label: `${place.name}, ${place.state}` }));
}

export async function searchPlacesNearZip(zip: string): Promise<Array<{ id: string; label: string }>> {
  const location = await resolveZip(zip);
  if (!location) return [];
  const places = await loadPlaces();
  return places
    .map((place) => ({ place, distance: distanceInKilometers(location, { latitude: place.latitude, longitude: place.longitude }) }))
    .sort((first, second) => first.distance - second.distance)
    .slice(0, PLACE_SEARCH_CONFIG.maxResults)
    .map(({ place }) => ({ id: place.id, label: `${place.name}, ${place.state}` }));
}

export async function resolvePlaceId(id: string): Promise<ResolvedLocation | null> {
  const place = await getPlace(id);
  if (!place) return null;
  const { encodeGeohash } = await import('./recommendations/geohash');
  return {
    latitude: place.latitude,
    longitude: place.longitude,
    geohash: encodeGeohash(place.latitude, place.longitude, 5),
    label: `${place.name}, ${place.state}`,
    source: 'place',
  };
}

export async function nearestPlaceLabel(latitude: number, longitude: number): Promise<string> {
  const places = await loadPlaces();
  const nearest = places
    .map((place) => ({ place, distance: distanceInKilometers({ latitude, longitude }, { latitude: place.latitude, longitude: place.longitude }) }))
    .sort((first, second) => first.distance - second.distance)[0];
  return nearest ? `${nearest.place.name}, ${nearest.place.state}` : 'Current area';
}
