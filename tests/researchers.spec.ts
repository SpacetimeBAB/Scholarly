import { test, expect } from '@playwright/test';
import { MAX_MILES, MIN_MILES, circleRing, groupByUniversity, initials, kmFromMiles, miles, talkingPoints, touchesArea, verifiedRecently } from '../src/features/researchers/helpers';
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
