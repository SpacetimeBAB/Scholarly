import { test, expect } from '@playwright/test';
import { debugEnabled } from '../src/lib/openalex/client';

test.describe.configure({ mode: 'serial' });

test('debug gate is disabled in production', () => {
  const original = process.env.NODE_ENV;
  Object.defineProperty(process.env, 'NODE_ENV', { value: 'production', configurable: true, enumerable: true, writable: true });
  expect(debugEnabled('1')).toBe(false);
  Object.defineProperty(process.env, 'NODE_ENV', { value: original, configurable: true, enumerable: true, writable: true });
});

test('unauthenticated requests to personal API routes return JSON 401', async ({ playwright }) => {
  const request = await playwright.request.newContext({ storageState: { cookies: [], origins: [] } });
  // Personal data stays account-only; the research read endpoints are open for local-only mode (see next test).
  const routes = ['/api/saved-researchers'];
  for (const route of routes) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(401);
    expect(response.headers()['content-type']).toContain('application/json');
    expect(await response.json()).toEqual({ error: 'Unauthorized' });
  }
  await request.dispose();
});

test('research read endpoints work logged out (local-only mode) but still validate input', async ({ playwright }) => {
  const request = await playwright.request.newContext({ storageState: { cookies: [], origins: [] } });
  const tooShort = await request.get('/api/papers?search=a');
  expect(tooShort.status()).toBe(400);
  const badPlace = await request.post('/api/places', { data: { q: 'a' } });
  expect(badPlace.status()).toBe(400);
  await request.dispose();
});

test('recommendations validates origin, JSON, geohash, place id, and debug', async ({ request }) => {
  const malformed = await request.post('/api/recommendations', { headers: { 'Content-Type': 'application/json' }, data: '{"consent":' });
  expect(malformed.status()).toBe(400);
  for (const geohash of ['zzzzzzz', 'ABCDE', 'a!b#c']) {
    const response = await request.post('/api/recommendations', { data: { geohash, consent: false } });
    expect(response.status()).toBe(400);
  }
  const place = await request.post('/api/recommendations', { data: { placeId: 'x'.repeat(40), consent: false } });
  expect(place.status()).toBe(400);
  const origin = await request.post('/api/recommendations', { headers: { Origin: 'https://evil.example' }, data: { consent: false } });
  expect(origin.status()).toBe(403);
  const debug = await request.post('/api/recommendations?debug=1', { data: { consent: false } });
  expect(debug.status()).toBe(400);
});

test('papers and saved-researchers validate pagination inputs', async ({ request }) => {
  const papers = await request.get('/api/papers?search=cosmology&page=2.5');
  expect(papers.status()).toBe(400);
  const cursor = await request.get('/api/saved-researchers?cursor=x),and(user_id.neq.0');
  expect(cursor.status()).toBe(400);
});

test('rapid invalid requests are rate limited before the 25th request', async ({ request }) => {
  const responses = await Promise.all(Array.from({ length: 25 }, () => request.post('/api/recommendations', { data: { consent: false } })));
  expect(responses.some((response) => response.status() === 429)).toBe(true);
  const places = await Promise.all(Array.from({ length: 25 }, () => request.post('/api/places', { data: { q: 'x' } })));
  expect(places.some((response) => response.status() === 429)).toBe(true);
});
