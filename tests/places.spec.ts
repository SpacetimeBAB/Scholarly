import { test, expect } from '@playwright/test';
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
