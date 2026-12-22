import { test, expect } from '@playwright/test';
import { FULL_SCORE, PROGRESS_KEY, SCORE_WEIGHTS, addEntries, claimProgress, deciphered, itemCode, markWordsSeen, wordsSeen, emptyProgress, founderUnlocked, keyFor, readProgress, score, topField, type Entry, type Progress, type ProgressEvent } from '../src/storage/progress';
import { unlockLabel, unlockedBy } from '../src/features/home/unlocks';
import { makeInterest } from '../src/storage/preferences';
import { TAXONOMY } from '../src/features/dashboard/taxonomy';
import { createSync } from '../src/features/progress/sync';
import { buildPaper } from '../src/features/home/layout';
import { allowed, wordCount, wordText } from '../src/features/home/place';
import { MAX_WORDS, VOCABULARY, vocabularyFor, vocabularyKey } from '../src/features/home/vocabulary';
import { scrambled } from '../src/ui/Scramble';

const day = '2026-01-01T00:00:00.000Z';
const entry = (event: ProgressEvent, item: string, field = 'physics', at = day): Entry => ({ event, item, field, at });
const done = (...entries: Entry[]) => addEntries(emptyProgress(), entries);
const many = (event: ProgressEvent, count: number) => Array.from({ length: count }, (_, i) => entry(event, `${event}${i}`));
function memory(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } };
}

test('a new visitor has nothing deciphered and no founder message', () => {
  const progress = emptyProgress();
  expect(score(progress)).toBe(0);
  expect(deciphered(progress)).toBe(0);
  expect(topField(progress)).toBeNull();
  expect(founderUnlocked(progress, new Date('2027-01-01'))).toBe(false);
  expect(wordCount(deciphered(progress))).toBe(0);
});

test('one search is enough for the first word, from that field', () => {
  const some = done(entry('search', 'a'));
  expect(wordCount(deciphered(some))).toBe(1);
  expect(vocabularyFor('physics')).toContain(wordText(topField(some), 0));
});

test('repeating one thing, or one kind of thing, does not unlock everything', () => {
  expect(score(done(entry('profile', 'a'), entry('profile', 'a'), entry('profile', 'a')))).toBe(SCORE_WEIGHTS.profile);
  for (const event of ['search', 'profile', 'paper_read', 'account', 'publish'] as const) {
    expect(score(done(...many(event, 500)))).toBeLessThan(FULL_SCORE);
  }
});

test('words follow the most used field, and the onboarding pick before that and on a tie', () => {
  expect(topField(emptyProgress(), 'biology')).toBe('biology');
  expect(topField(done(entry('search', 'a'), entry('profile', 'b', 'biology'), entry('profile', 'c', 'biology')), 'physics')).toBe('biology');
  expect(topField(done(entry('search', 'a'), entry('search', 'b', 'biology')), 'biology')).toBe('biology');
  expect(topField(done(entry('account', 'a', 'general')), 'chemistry')).toBe('chemistry');
  expect(vocabularyKey('Engineering', 'Biomedical engineering')).toBe('engineering');
  expect(vocabularyKey('Medicine', 'Oncology')).toBe('biology');
});

test('founder message needs heavy use and about two months', () => {
  const heavy = done(...many('profile', 10), ...many('email', 3));
  expect(score(heavy)).toBeGreaterThanOrEqual(FULL_SCORE);
  expect(founderUnlocked(heavy, new Date('2026-01-20'))).toBe(false);
  expect(founderUnlocked(heavy, new Date('2026-03-15'))).toBe(true);
});

test('stored progress round-trips and corrupt data resets', () => {
  const saved = done(entry('search', 'a'), entry('email', 'b'));
  expect(readProgress(memory({ [PROGRESS_KEY]: JSON.stringify(saved) }))).toEqual(saved);
  expect(readProgress(memory({ [PROGRESS_KEY]: '{broken' })).entries).toEqual([]);
  expect(readProgress(memory({ [PROGRESS_KEY]: '{"entries":[{"event":"cheat"},null]}' })).entries).toEqual([]);
});

test('each account keeps its own progress, and signed-out progress moves to the first to sign in', () => {
  const storage = memory({ [PROGRESS_KEY]: JSON.stringify(done(entry('search', 'a'))) });
  claimProgress(storage, 'ana');
  claimProgress(storage, 'ben');
  expect(readProgress(storage, keyFor('ana')).entries).toHaveLength(1);
  expect(readProgress(storage, keyFor('ben')).entries).toEqual([]);
  expect(readProgress(storage).entries).toEqual([]);
});

test('each word says which action unlocked it, in the order things were done', () => {
  const some = done(entry('email', 'b', 'physics', '2026-02-02T00:00:00.000Z'), entry('search', 'a', 'biology'));
  expect(unlockedBy(some, 0)?.event).toBe('search');
  expect(unlockedBy(some, 1)?.event).toBe('email');
  expect(unlockedBy(some, 40)).toBeNull();
  expect(unlockLabel(unlockedBy(some, 0)!, [])).toBe('Unlocked by a biology search · Jan 1');
  const area = makeInterest('Physics', 'Plasma physics');
  const search = { ...entry('search', 'a'), item: itemCode(area.id), at: '2026-12-22T12:00:00.000Z' };
  expect(unlockLabel(search, [area])).toBe('Unlocked by searching Plasma physics · Dec 22');
});

test('words already shown are remembered for each account, and move with signed-out progress', () => {
  const storage = memory({ [PROGRESS_KEY]: JSON.stringify(done(entry('search', 'a'))) });
  expect(wordsSeen(null, storage)).toBe(0);
  markWordsSeen(null, 7, storage);
  markWordsSeen(null, 3, storage);
  expect(wordsSeen(null, storage)).toBe(7);
  claimProgress(storage, 'ana');
  expect(wordsSeen('ana', storage)).toBe(7);
  expect(wordsSeen(null, storage)).toBe(0);
});

test('the first time something was done is the one kept', () => {
  const now = entry('account', 'a', 'general', '2026-06-01T00:00:00.000Z');
  const first = entry('account', 'a', 'general', '2026-01-01T00:00:00.000Z');
  expect(addEntries(done(now), [first]).entries).toEqual([first]);
  const kept = done(first);
  expect(addEntries(kept, [now])).toBe(kept);
});

// A stand-in for the account's table
function account(rows: Array<Record<string, string>>, broken = false) {
  const error = broken ? { message: 'no such table' } : null;
  const client = { from: () => ({
    select: () => ({ eq: () => ({ limit: async () => ({ data: broken ? null : [...rows], error }) }) }),
    upsert: async (added: Array<Record<string, string>>) => { if (!broken) rows.push(...added); return { error }; },
  }) };
  return client as unknown as Parameters<typeof createSync>[0];
}
const device = (start: Progress) => {
  let progress = start;
  return { getOwner: () => 'ana', getProgress: () => progress, keepEntries: (added: Entry[]) => { progress = addEntries(progress, added); } };
};

test('progress follows the account to another device, sending each thing once', async () => {
  const rows: Array<Record<string, string>> = [];
  const laptop = device(done(entry('search', 'a')));
  await createSync(account(rows), laptop).pull();
  expect(rows).toHaveLength(1);
  const phone = device(done(entry('profile', 'b')));
  const sync = createSync(account(rows), phone);
  await sync.pull();
  await sync.push();
  expect(rows).toHaveLength(2);
  expect(phone.getProgress().entries).toHaveLength(2);
});

test('without the table, progress stays on the device', async () => {
  const only = device(done(entry('search', 'a')));
  await createSync(account([], true), only).pull();
  expect(only.getProgress().entries).toHaveLength(1);
});

test('the paper layout is deterministic and has four columns with one headline paragraph', () => {
  expect(buildPaper()).toEqual(buildPaper());
  const columns = buildPaper();
  expect(columns).toHaveLength(4);
  expect(columns.flatMap((column) => column.blocks).filter((block) => block.kind === 'hero')).toHaveLength(1);
});

test('no word appears more than twice, in any field', () => {
  for (const [field, list] of Object.entries(VOCABULARY)) {
    expect(new Set(list).size, field).toBe(list.length);
    const shown = Array.from({ length: MAX_WORDS }, (_, rank) => wordText(field, rank));
    for (const word of shown) expect(shown.filter((other) => other === word).length, word).toBeLessThanOrEqual(2);
  }
});

test('every onboarding field has words of its own or a close neighbour\'s', () => {
  for (const { field, subfields } of TAXONOMY) {
    for (const subfield of subfields) expect(vocabularyKey(field, subfield), `${field} / ${subfield}`).not.toBe('general');
  }
  expect(vocabularyKey('dark energy')).toBe('physics');
  expect(vocabularyKey('Energy', 'Batteries')).toBe('energy');
});

test('a fetch that failed is tried again with the next action', async () => {
  let online = false;
  const rows: Array<Record<string, string>> = [];
  const client = { from: () => ({
    select: () => ({ eq: () => ({ limit: async () => (online ? { data: [], error: null } : { data: null, error: { message: 'offline' } }) }) }),
    upsert: async (added: Array<Record<string, string>>) => { rows.push(...added); return { error: null }; },
  }) } as unknown as Parameters<typeof createSync>[0];
  const sync = createSync(client, device(done(entry('search', 'a'))));
  await sync.pull();
  expect(rows).toHaveLength(0);
  online = true;
  await sync.push();
  expect(rows).toHaveLength(1);
});

test('a database without the newer fields still takes the other rows', async () => {
  const rows: Array<Record<string, string>> = [];
  const client = { from: () => ({
    select: () => ({ eq: () => ({ limit: async () => ({ data: [], error: null }) }) }),
    upsert: async (added: Array<Record<string, string>>) => {
      if (added.some((row) => row.field === 'energy')) return { error: { message: 'check constraint' } };
      rows.push(...added); return { error: null };
    },
  }) } as unknown as Parameters<typeof createSync>[0];
  await createSync(client, device(done(entry('search', 'a'), entry('search', 'b', 'energy')))).pull();
  expect(rows.map((row) => row.field)).toEqual(['physics']);
});

test('words keep their distance from each other and from the headline', () => {
  const screen = { left: 0, top: 0, right: 800, bottom: 600 };
  const at = (left: number, top: number) => ({ box: { left, top, right: left + 60, bottom: top + 14 }, within: screen });
  expect(allowed([at(0, 0), at(70, 0)], [])).toBe(false); // right beside
  expect(allowed([at(0, 0), at(0, 26)], [])).toBe(false); // the row below
  expect(allowed([at(0, 0), at(160, 0), at(0, 60)], [])).toBe(true);
  expect(allowed([at(100, 100)], [{ left: 90, top: 90, right: 200, bottom: 140 }])).toBe(false);
  expect(allowed([at(780, 0)], [])).toBe(false); // cut off by the edge
});

test('scramble keeps spaces and reveals from the left', () => {
  const fixed = () => 0;
  expect(scrambled('ab cd', 0, fixed)).toBe('aa aa');
  expect(scrambled('quantum field', 3, fixed).slice(0, 3)).toBe('qua');
  expect(scrambled('abc', 3, fixed)).toBe('abc');
});
