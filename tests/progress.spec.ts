import { test, expect } from '@playwright/test';
import { FULL_SCORE, deciphered, emptyProgress, founderUnlocked, readProgress, score, PROGRESS_KEY } from '../src/storage/progress';
import { buildPaper, type Block, type Token } from '../src/features/home/layout';
import { vocabularyFor } from '../src/features/home/vocabulary';
import { scrambled } from '../src/ui/Scramble';

// Every bar/word token on the page, in order
const allTokens = (columns: ReturnType<typeof buildPaper>): Token[] => columns.flatMap((column) => column.blocks.flatMap((block: Block) => {
  if (block.kind === 'paragraph' || block.kind === 'heading') return block.tokens;
  if (block.kind === 'hero') return [...block.before, ...block.afterTitle, ...block.afterTagline, ...block.afterButton];
  return [];
}));

const memory = (value?: string) => ({ getItem: () => value ?? null, setItem: () => {} });

test('a new visitor has nothing deciphered and no founder message', () => {
  const progress = emptyProgress(new Date('2026-01-01'));
  expect(score(progress)).toBe(0);
  expect(deciphered(progress)).toBe(0);
  expect(founderUnlocked(progress, new Date('2027-01-01'))).toBe(false);
  expect(allTokens(buildPaper(null, 0)).some((token) => token.kind === 'word')).toBe(false);
});

test('using the site deciphers words from the visitor field', () => {
  const some = { ...emptyProgress(new Date('2026-01-01')), counts: { account: 1, email: 0, paper_read: 3, search: 0 }, field: 'dark energy' };
  const fraction = deciphered(some);
  expect(fraction).toBeGreaterThan(0);
  const words = allTokens(buildPaper(some.field, fraction)).filter((token) => token.kind === 'word').map((token) => token.text);
  expect(words.length).toBeGreaterThan(0);
  expect(words.every((word) => vocabularyFor('physics').includes(word))).toBe(true);
});

test('founder message needs heavy use and about two months', () => {
  const heavy = { ...emptyProgress(new Date('2026-01-01')), counts: { account: 1, email: 2, paper_read: 5, search: 5 } };
  expect(score(heavy)).toBeGreaterThanOrEqual(FULL_SCORE);
  expect(founderUnlocked(heavy, new Date('2026-01-20'))).toBe(false);
  expect(founderUnlocked(heavy, new Date('2026-03-15'))).toBe(true);
});

test('stored progress round-trips and corrupt data resets', () => {
  const saved = { firstSeen: '2026-02-02T00:00:00.000Z', counts: { account: 1, email: 0, paper_read: 2, search: 0 }, field: 'biology' };
  expect(readProgress(memory(JSON.stringify(saved)))).toEqual(saved);
  expect(readProgress(memory('{broken')).counts.account).toBe(0);
  expect(readProgress(memory(JSON.stringify({ firstSeen: 5 }))).counts.email).toBe(0);
  expect(PROGRESS_KEY).toBe('scholarly.progress.v1');
});

test('the paper layout is deterministic and has four columns with one headline paragraph', () => {
  expect(buildPaper('physics', 0.5)).toEqual(buildPaper('physics', 0.5));
  const columns = buildPaper(null, 0);
  expect(columns).toHaveLength(4);
  expect(columns.flatMap((column) => column.blocks).filter((block) => block.kind === 'hero')).toHaveLength(1);
});

test('scramble keeps spaces and reveals from the left', () => {
  const fixed = () => 0;
  expect(scrambled('ab cd', 0, fixed)).toBe('aa aa');
  expect(scrambled('quantum field', 3, fixed).slice(0, 3)).toBe('qua');
  expect(scrambled('abc', 3, fixed)).toBe('abc');
});
