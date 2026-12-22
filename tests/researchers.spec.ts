import { test, expect } from '@playwright/test';
import { MAX_MILES, MIN_MILES, circleRing, groupByUniversity, initials, kmFromMiles, miles, talkingPoints, touchesArea, verifiedRecently } from '../src/features/researchers/helpers';
import { authorNameKey } from '../src/lib/recommendations/matching';
import { settleBatches } from '../src/lib/recommendations/batches';
import { checkRateLimit } from '../src/lib/rate-limit';
import type { ResearcherSummary } from '../src/lib/recommendations/types';

const person = (id: string, instId: string): ResearcherSummary => ({
  id, name: id, institution: { id: instId, name: instId, lat: 1, lng: 2 }, topics: [], matchScore: 1, matchReasons: [], distanceKm: 10, recentWorks: 1, affiliationLastSeenYear: 2025,
});

test('verifiedRecently accepts the last two years only', () => {
  const now = new Date('2026-12-20');
  expect(verifiedRecently(2026, now)).toBe(true);
  expect(verifiedRecently(2024, now)).toBe(true);
  expect(verifiedRecently(2023, now)).toBe(false);
  expect(verifiedRecently(null, now)).toBe(false);
});

test('initials and miles', () => {
  expect(initials('Dana Q. Lee')).toBe('DL');
  expect(initials('Plato')).toBe('P');
  expect(initials('')).toBe('?');
  expect(miles(100)).toBe(62);
  expect(miles(null)).toBeNull();
});

test('groupByUniversity keeps ranked order inside each pin', () => {
  const groups = groupByUniversity([person('a', 'u1'), person('b', 'u2'), person('c', 'u1')]);
  expect(groups.map((g) => g.id)).toEqual(['u1', 'u2']);
  expect(groups[0].researchers.map((r) => r.id)).toEqual(['a', 'c']);
});

test('talkingPoints uses real titles, skips duplicates, caps the count', () => {
  const pubs = ['A', 'a', 'B', 'C', 'D'].map((title, i) => ({ id: String(i), title, year: 2024, venue: null, citedBy: 0 }));
  expect(talkingPoints(pubs)).toEqual(['A (2024)', 'B (2024)', 'C (2024)']);
});

test('radius helpers: 20 to 300 miles stays inside the API limit, circle is closed', () => {
  expect(kmFromMiles(MIN_MILES)).toBe(32);
  expect(kmFromMiles(MAX_MILES)).toBeLessThanOrEqual(500);
  const ring = circleRing(26, -80, kmFromMiles(20));
  expect(ring[0]).toEqual(ring[ring.length - 1]);
  expect(Math.max(...ring.map(([, lat]) => lat)) - 26).toBeCloseTo(32 / 111.32, 3);
});

test('touchesArea matches on title or topic tags only, never on part of a word', () => {
  const paper = { id: 'W1', title: 'Time delay effects', year: 2026, venue: null, citedBy: 0, tags: ['Cosmology and Gravitation Theories'] };
  expect(touchesArea(paper, 'Cosmology')).toBe(true);
  expect(touchesArea(paper, 'Genetics')).toBe(false);
  expect(touchesArea({ ...paper, tags: [], title: 'Start of a study' }, 'Art')).toBe(false);
});

test('touchesArea does not count a longer word that only starts the same way', () => {
  const paper = { id: 'W1', title: 'Artificial intelligence in clinics', year: 2026, venue: null, citedBy: 0, tags: ['Neural Networks'] };
  expect(touchesArea(paper, 'Art')).toBe(false);
  expect(touchesArea(paper, 'Neural Network')).toBe(true);
});

test('settleBatches runs a few at a time, keeps what loads and gives up on slow ones', async () => {
  let running = 0;
  let most = 0;
  const results = await settleBatches([1, 2, 3, 4, 5], async (n) => {
    most = Math.max(most, ++running);
    await new Promise((resolve) => setTimeout(resolve, n === 4 ? 2_000 : 10));
    running -= 1;
    if (n === 2) throw new Error('down');
    return n;
  }, 2, 300);
  expect(most).toBeLessThanOrEqual(3); // the slow one keeps running after it is given up on
  expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected', 'fulfilled', 'rejected', 'fulfilled']);
});

test('a weighted rate limit refuses what does not fit without using it up', () => {
  const key = `test-${Math.random()}`;
  expect(checkRateLimit(key, 10, 60_000, 8)).toBe(true);
  expect(checkRateLimit(key, 10, 60_000, 8)).toBe(false);
  expect(checkRateLimit(key, 10, 60_000, 2)).toBe(true);
});

test('different people with accented or non-Latin names are not merged', () => {
  const key = (name: string) => authorNameKey(name, 'I1');
  expect(key('José Peña')).not.toBe(key('Jorge Acuña'));
  expect(key('王伟')).not.toBe(key('李娜'));
  expect(key('Иван Петров')).not.toBe(key('Анна Смирнова'));
  expect(key('Jürgen Müller')).toBe(key('J. Muller'));
});
