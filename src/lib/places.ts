// Place lookup: US places come from the Census, the rest of the world from GeoNames (see scripts/build-*places.mjs).
import placesData from '../../data/places.json';
import usPopulations from '../../data/us-place-populations.json';
import worldData from '../../data/world-places.json';
import { distanceInKilometers, encodeGeohash } from './recommendations/geohash';
import { resolveZip, type ResolvedLocation } from './recommendations/location';

export type Place = {
  id: string;
  label: string; // "Boston, MA" in the US, "Oxford, United Kingdom" elsewhere
  latitude: number;
  longitude: number;
  population: number;
  landArea: number;
  us: boolean;
  name: string;
  countryNames: string[]; // what may follow the city name when typing: a state, or a country and its codes
};

type CensusPlace = { id: string; name: string; state: string; latitude: number; longitude: number; landArea: number };
type WorldPlace = [id: string, name: string, country: string, latitude: number, longitude: number, population: number];

// What people type for a country when it is not its two-letter code
const COUNTRY_ALIASES: Record<string, string[]> = { GB: ['uk', 'england', 'scotland', 'wales'] };

export const PLACE_SEARCH_CONFIG = {
  maxResults: 8,
  minQueryLength: 2,
  maxQueryLength: 60,
};

// Lower case without accents, so "zurich" finds "Zürich"
const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Accent-free spellings used by typing search, worked out on the first search only (naming a location skips this)
const searchKeyCache = new WeakMap<Place, { name: string; full: string[] }>();
function keysOf(place: Place) {
  let keys = searchKeyCache.get(place);
  if (!keys) {
    keys = { name: fold(place.name), full: place.countryNames.map((country) => fold(`${place.name}, ${country}`)) };
    searchKeyCache.set(place, keys);
  }
  return keys;
}

// Joins both sources into one list, built once and reused across requests
let index: { places: Place[]; byId: Map<string, Place> } | null = null;

function loadPlaces() {
  if (index) return index;
  const populations = usPopulations as Record<string, number>;
  const us = (placesData as CensusPlace[]).map((place): Place => ({
    id: place.id,
    label: `${place.name}, ${place.state}`,
    latitude: place.latitude,
    longitude: place.longitude,
    population: populations[place.id] ?? 0,
    landArea: place.landArea,
    us: true,
    name: place.name,
    countryNames: [place.state],
  }));
  const countries = worldData.countries as Record<string, string>;
  const world = (worldData.places as WorldPlace[]).map(([id, name, code, latitude, longitude, population]): Place => ({
    id,
    label: `${name}, ${countries[code]}`,
    latitude,
    longitude,
    population,
    landArea: 0,
    us: false,
    name,
    countryNames: [countries[code], code, ...(COUNTRY_ALIASES[code] ?? [])],
  }));
  const places = [...us, ...world];
  index = { places, byId: new Map(places.map((place) => [place.id, place])) };
  return index;
}

export function getPlace(id: string): Place | null {
  return loadPlaces().byId.get(id) ?? null;
}

// Finds cities matching what was typed: exact name first, then names starting with it, then the biggest
export async function searchPlaces(query: string): Promise<Array<{ id: string; label: string }>> {
  const normalized = fold(query.trim());
  const rank = (place: Place) => {
    const { name } = keysOf(place);
    return name === normalized ? 2 : name.startsWith(normalized) ? 1 : 0;
  };
  const matches = loadPlaces().places
    .filter((place) => keysOf(place).full.some((key) => key.includes(normalized)))
    .sort((first, second) => rank(second) - rank(first) || second.population - first.population || second.landArea - first.landArea);
  // Two towns that would read the same are listed once (the bigger one)
  const labels = new Map<string, string>();
  for (const place of matches) {
    if (!labels.has(place.label)) labels.set(place.label, place.id);
    if (labels.size === PLACE_SEARCH_CONFIG.maxResults) break;
  }
  return [...labels].map(([label, id]) => ({ id, label }));
}

// US ZIP codes only: lists the US places closest to the ZIP
export async function searchPlacesNearZip(zip: string): Promise<Array<{ id: string; label: string }>> {
  const location = resolveZip(zip);
  if (!location) return [];
  return loadPlaces().places
    .filter((place) => place.us)
    .map((place) => ({ place, distance: distanceInKilometers(location, place) }))
    .sort((first, second) => first.distance - second.distance)
    .slice(0, PLACE_SEARCH_CONFIG.maxResults)
    .map(({ place }) => ({ id: place.id, label: place.label }));
}

export async function resolvePlaceId(id: string): Promise<ResolvedLocation | null> {
  const place = getPlace(id);
  if (!place) return null;
  return {
    latitude: place.latitude,
    longitude: place.longitude,
    geohash: encodeGeohash(place.latitude, place.longitude, 5),
    label: place.label,
    source: 'place',
  };
}

// Names the closest place to a point (one pass, no sorting of the whole index)
export async function nearestPlaceLabel(latitude: number, longitude: number): Promise<string> {
  let nearest: Place | null = null;
  let best = Infinity;
  for (const place of loadPlaces().places) {
    const distance = distanceInKilometers({ latitude, longitude }, place);
    if (distance < best) { nearest = place; best = distance; }
  }
  return nearest?.label ?? 'Current area';
}

// Whether the closest place to a point is in the United States (grant databases only cover US research)
export function isInUs(latitude: number, longitude: number): boolean {
  let nearest: Place | null = null;
  let best = Infinity;
  for (const place of loadPlaces().places) {
    const distance = distanceInKilometers({ latitude, longitude }, place);
    if (distance < best) { nearest = place; best = distance; }
  }
  return nearest?.us ?? false;
}

// The US states that have a place inside the circle, for asking the grant databases state by state
export function usStatesWithin(latitude: number, longitude: number, radiusKm: number): string[] {
  const states = new Set<string>();
  for (const place of loadPlaces().places) {
    if (place.us && !states.has(place.countryNames[0]) && distanceInKilometers({ latitude, longitude }, place) <= radiusKm) states.add(place.countryNames[0]);
  }
  return [...states].sort();
}

// Finds a US city by name and state, for a grant whose ZIP code is not in the index
export function findUsPlace(city: string, state: string): { latitude: number; longitude: number } | null {
  const name = fold(city.trim());
  return loadPlaces().places.find((place) => place.us && place.countryNames[0] === state && keysOf(place).name === name) ?? null;
}
