import { test, expect } from '@playwright/test';
import { coarseSource } from '../src/lib/recommendations/geohash';
import { nearestPlaceLabel, resolvePlaceId, searchPlaces, searchPlacesNearZip } from '../src/lib/places';

test('cities can be found and named outside the US', async () => {
  const labels = async (query: string) => (await searchPlaces(query)).map((p) => p.label);
  expect((await labels('london'))[0]).toBe('London, United Kingdom');
  expect(await labels('oxford, uk')).toContain('Oxford, United Kingdom');
  expect((await labels('zurich'))[0]).toBe('Zürich, Switzerland');
  expect((await labels('boston'))[0]).toBe('Boston, MA');
  expect(await nearestPlaceLabel(51.752, -1.258)).toBe('Oxford, United Kingdom');
  const [oxford] = await searchPlaces('oxford, uk');
  expect((await resolvePlaceId(oxford.id))?.geohash).toHaveLength(5);
  expect((await searchPlacesNearZip('02139'))[0].label).toContain(', MA');
});

test('a device position is rounded before it leaves the browser', () => {
  expect(coarseSource({ latitude: 42.3601, longitude: -71.0589 })).toEqual({ geohash: 'drt2z' });
  expect(coarseSource({ placeId: 'p1' })).toEqual({ placeId: 'p1' });
});
