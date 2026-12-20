import { test, expect } from '@playwright/test';
import { AI_DAILY_LIMIT, aiRemaining, emptyPreferences, makeInterest, readPreferences, toggleActive, PREFERENCES_KEY, type Preferences } from '../src/storage/preferences';

const memory = (value?: string) => ({ getItem: () => value ?? null, setItem: () => {} });
const withAreas = (): Preferences => {
  const a = makeInterest('Physics', 'Cosmology');
  const b = makeInterest('Biology', 'Genetics');
  return { ...emptyPreferences(), onboarded: true, interests: [a, b], activeIds: [a.id, b.id] };
};

test('new visitors have no areas and the full AI allowance', () => {
  const prefs = readPreferences(memory(), new Date('2026-05-01'));
  expect(prefs.onboarded).toBe(false);
  expect(prefs.interests).toEqual([]);
  expect(aiRemaining(prefs, new Date('2026-05-01'))).toBe(AI_DAILY_LIMIT);
});

test('several areas can be active but the last one cannot be switched off', () => {
  let prefs = withAreas();
  prefs = toggleActive(prefs, prefs.interests[0].id);
  expect(prefs.activeIds).toEqual([prefs.interests[1].id]);
  expect(toggleActive(prefs, prefs.interests[1].id)).toBe(prefs);
});

test('the AI allowance counts down and resets on a new day', () => {
  const prefs = { ...emptyPreferences(new Date('2026-05-01')), ai: { day: '2026-05-01', used: 5 } };
  expect(aiRemaining(prefs, new Date('2026-05-01T12:00:00Z'))).toBe(0);
  expect(aiRemaining(prefs, new Date('2026-05-02T12:00:00Z'))).toBe(AI_DAILY_LIMIT);
});

test('saved data survives a read, bad data resets, and stale active ids are dropped', () => {
  const prefs = { ...withAreas(), activeIds: ['gone', 'physics/cosmology'] };
  const read = readPreferences(memory(JSON.stringify(prefs)));
  expect(read.activeIds).toEqual(['physics/cosmology']);
  expect(readPreferences(memory('{nope')).interests).toEqual([]);
  expect(PREFERENCES_KEY).toBe('scholarly.preferences.v1');
});
