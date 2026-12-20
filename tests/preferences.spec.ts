import { test, expect } from '@playwright/test';
import { AI_DAILY_LIMIT, aiRemaining, emptyPreferences, makeInterest, readPreferences, setActive, PREFERENCES_KEY, type Preferences } from '../src/storage/preferences';

const memory = (value?: string) => ({ getItem: () => value ?? null, setItem: () => {} });
const withAreas = (): Preferences => {
  const a = makeInterest('Physics', 'Cosmology');
  const b = makeInterest('Biology', 'Genetics');
  return { ...emptyPreferences(), onboarded: true, interests: [a, b], activeId: a.id };
};

test('new visitors have no areas and the full AI allowance', () => {
  const prefs = readPreferences(memory(), new Date('2026-05-01'));
  expect(prefs.onboarded).toBe(false);
  expect(prefs.interests).toEqual([]);
  expect(aiRemaining(prefs, new Date('2026-05-01'))).toBe(AI_DAILY_LIMIT);
});

test('only one area is active at a time and unknown ids are ignored', () => {
  const prefs = withAreas();
  const next = setActive(prefs, prefs.interests[1].id);
  expect(next.activeId).toBe(prefs.interests[1].id);
  expect(setActive(next, 'nope')).toBe(next);
});

test('the AI allowance counts down and resets on a new day', () => {
  const prefs = { ...emptyPreferences(new Date('2026-05-01')), ai: { day: '2026-05-01', used: 5 } };
  expect(aiRemaining(prefs, new Date('2026-05-01T12:00:00Z'))).toBe(0);
  expect(aiRemaining(prefs, new Date('2026-05-02T12:00:00Z'))).toBe(AI_DAILY_LIMIT);
});

test('saved data survives a read, bad data resets, and older saves keep their first valid active area', () => {
  const prefs = withAreas();
  expect(readPreferences(memory(JSON.stringify(prefs))).activeId).toBe('physics/cosmology');
  const legacy = { ...prefs, activeId: undefined, activeIds: ['gone', 'biology/genetics'] };
  expect(readPreferences(memory(JSON.stringify(legacy))).activeId).toBe('biology/genetics');
  expect(readPreferences(memory('{nope')).interests).toEqual([]);
  expect(PREFERENCES_KEY).toBe('scholarly.preferences.v1');
});
