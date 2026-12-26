import zcta from '../../../data/zcta.json';

export type ResolvedLocation = {
  latitude: number;
  longitude: number;
  geohash: string;
  label: string;
  source: 'city' | 'place';
};

type Coordinates = { latitude: number; longitude: number };

// ZIP -> centroid lookup, built once and reused across requests
let zipRecords: Map<string, Coordinates> | null = null;

function loadZipRecords(): Map<string, Coordinates> {
  zipRecords ??= new Map((zcta as Array<{ zip: string } & Coordinates>).map((record) => [
    record.zip,
    { latitude: record.latitude, longitude: record.longitude },
  ]));
  return zipRecords;
}

export function isZipCode(value: string): boolean {
  return /^\d{5}(-\d{4})?$/.test(value.trim());
}

// Finds the center of a ZIP code
export function resolveZip(value: string): Coordinates | null {
  return loadZipRecords().get(value.trim().slice(0, 5)) ?? null;
}
