// Reads the location in a search request and reduces it to a coarse one. Raw coordinates are never kept.
import type { NextResponse } from 'next/server';
import { fail } from '../api/errors';
import { isValidGeohash } from '../api/guard';
import { nearestPlaceLabel, resolvePlaceId } from '../places';
import { decodeGeohash, encodeGeohash } from './geohash';
import type { ResolvedLocation } from './location';

export type LocationBody = { geohash?: string; placeId?: string; latitude?: number; longitude?: number };

// Reads a search request's body; nothing is looked up without the student's consent.
export async function readLocationSearch<T extends object>(request: Request): Promise<{ body: LocationBody & T } | { response: NextResponse }> {
  let body: (LocationBody & T & { consent?: boolean }) | null;
  try {
    body = await request.json();
  } catch {
    return { response: fail('Malformed JSON.', 400) };
  }
  return body?.consent === true ? { body } : { response: fail('Location consent is required.', 400) };
}

export async function resolveRequestLocation(body: LocationBody): Promise<{ location: ResolvedLocation } | { response: NextResponse }> {
  const refuse = (error: string, status: number) => ({ response: fail(error, status) });
  if (isValidGeohash(body.geohash)) {
    const decoded = decodeGeohash(body.geohash);
    return { location: { ...decoded, geohash: body.geohash.toLowerCase(), label: await nearestPlaceLabel(decoded.latitude, decoded.longitude), source: 'city' } };
  }
  if (body.placeId !== undefined && (typeof body.placeId !== 'string' || body.placeId.length > 40)) return refuse('Place id is invalid.', 400);
  if (body.placeId?.trim()) {
    const location = await resolvePlaceId(body.placeId.trim());
    return location ? { location } : refuse('Place not found.', 404);
  }
  const { latitude, longitude } = body;
  if (latitude !== undefined && longitude !== undefined && Number.isFinite(latitude) && Number.isFinite(longitude)
    && latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180) {
    return { location: { latitude, longitude, geohash: encodeGeohash(latitude, longitude, 5), label: await nearestPlaceLabel(latitude, longitude), source: 'city' } };
  }
  if (body.geohash !== undefined) return refuse('Geohash is invalid.', 400);
  return refuse('Provide a valid city, ZIP code, or location permission.', 400);
}
