import { test, expect } from '@playwright/test';
import { FIELD_WORDS, buildHeroLines, decipheredFraction, fieldFor, founderMessageUnlocked, usageScore } from '../src/lib/hero/decipher';

const base = { account: 0, email: 0, paper_read: 0, search: 0, firstSeen: '2026-01-01T00:00:00.000Z' };

test('a brand-new visitor sees only scribbles', () => {
  expect(decipheredFraction(base)).toBe(0);
  const lines = buildHeroLines('physics', 0);
  expect(lines.flat().some((word) => word.real)).toBe(false);
});

test('using the site deciphers more words from the right field', () => {
  const some = decipheredFraction({ ...base, account: 1, paper_read: 3 });
  expect(some).toBeGreaterThan(0);
  const real = buildHeroLines('physics', some).flat().filter((word) => word.real).map((word) => word.text);
  expect(real.length).toBeGreaterThan(0);
  expect(real.every((word) => FIELD_WORDS.physics.includes(word))).toBe(true);
  expect(buildHeroLines('physics', 1).flat().filter((word) => word.real).length)
    .toBeGreaterThan(buildHeroLines('physics', some).flat().filter((word) => word.real).length);
});

test('the layout is stable between renders', () => {
  expect(buildHeroLines('biology', 0.5)).toEqual(buildHeroLines('biology', 0.5));
});

test('research areas map to vocabularies', () => {
  expect(fieldFor('dark energy')).toBe('physics');
  expect(fieldFor('CRISPR gene editing')).toBe('biology');
  expect(fieldFor('machine learning')).toBe('computer science');
  expect(fieldFor(null)).toBe('general');
});

test('founder message needs both heavy use and about two months', () => {
  const heavy = { ...base, account: 1, email: 2, paper_read: 5, search: 5 };
  expect(usageScore(heavy)).toBeGreaterThanOrEqual(40);
  expect(founderMessageUnlocked(heavy, new Date('2026-01-10'))).toBe(false);
  expect(founderMessageUnlocked(heavy, new Date('2026-03-15'))).toBe(true);
  expect(founderMessageUnlocked({ ...base, account: 1 }, new Date('2027-01-01'))).toBe(false);
});
