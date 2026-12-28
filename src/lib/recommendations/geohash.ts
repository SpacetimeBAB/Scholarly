const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function encodeGeohash(latitude: number, longitude: number, precision = 5): string {
  let latRange: [number, number] = [-90, 90];
  let lonRange: [number, number] = [-180, 180];
  let isEven = true;
  let bit = 0;
  let character = 0;
  let result = '';

  while (result.length < precision) {
    const range = isEven ? lonRange : latRange;
    const value = isEven ? longitude : latitude;
    const midpoint = (range[0] + range[1]) / 2;

    if (value >= midpoint) {
      character = character * 2 + 1;
      if (isEven) lonRange = [midpoint, range[1]];
      else latRange = [midpoint, range[1]];
    } else {
      character *= 2;
      if (isEven) lonRange = [range[0], midpoint];
      else latRange = [range[0], midpoint];
    }

    isEven = !isEven;
    bit += 1;

    if (bit === 5) {
      result += BASE32[character];
      bit = 0;
      character = 0;
    }
  }

  return result;
}

export function decodeGeohash(geohash: string): { latitude: number; longitude: number } {
  let latRange: [number, number] = [-90, 90];
  let lonRange: [number, number] = [-180, 180];
  let isEven = true;

  for (const symbol of geohash.toLowerCase()) {
    const value = BASE32.indexOf(symbol);
    if (value < 0) throw new Error('Invalid geohash');

    for (let bit = 4; bit >= 0; bit -= 1) {
      const midpoint = (isEven ? lonRange : latRange);
      const split = (midpoint[0] + midpoint[1]) / 2;
      const upper = ((value >> bit) & 1) === 1;

      if (isEven) lonRange = upper ? [split, midpoint[1]] : [midpoint[0], split];
      else latRange = upper ? [split, midpoint[1]] : [midpoint[0], split];
      isEven = !isEven;
    }
  }

  return {
    latitude: (latRange[0] + latRange[1]) / 2,
    longitude: (lonRange[0] + lonRange[1]) / 2,
  };
}

export function distanceInKilometers(first: { latitude: number; longitude: number }, second: { latitude: number; longitude: number }): number {
  const earthRadius = 6371;
  const toRadians = (value: number) => value * Math.PI / 180;
  const latitudeDelta = toRadians(second.latitude - first.latitude);
  const longitudeDelta = toRadians(second.longitude - first.longitude);
  const latitudeOne = toRadians(first.latitude);
  const latitudeTwo = toRadians(second.latitude);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(latitudeOne) * Math.cos(latitudeTwo) * Math.sin(longitudeDelta / 2) ** 2;

  return earthRadius * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

// Rounds a device position to a coarse area in the browser, so exact coordinates are never sent to our server
export function coarseSource<T extends object>(source: T): T | { geohash: string } {
  return 'latitude' in source && 'longitude' in source ? { geohash: encodeGeohash(Number(source.latitude), Number(source.longitude)) } : source;
}
