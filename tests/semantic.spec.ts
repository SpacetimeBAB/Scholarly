import { test, expect } from '@playwright/test';
import { checkRateLimit, refundRateLimit } from '../src/lib/rate-limit';
import { limitMessage, returnSearch, scramble, takeSearch, DAILY_SEARCHES } from '../src/lib/papers/searchUsage';
import { bookSlot, cachedAnswer, cleanQuestion, keepAnswer, questionWords, searchFailure } from '../src/lib/papers/semantic';

test('questions are tidied and length checked', () => {
  expect(cleanQuestion('  why   is the sky\nblue? ')).toBe('why is the sky blue?');
  expect(cleanQuestion('a')).toBeNull();
  expect(cleanQuestion('x'.repeat(301))).toBeNull();
  expect(cleanQuestion(42)).toBeNull();
  expect(cleanQuestion('?!?')).toBeNull();
});

test('answers are reused for a day, whatever the capitals', () => {
  keepAnswer('Black holes', [], 1_000);
  expect(cachedAnswer('black HOLES', 2_000)).toEqual([]);
  expect(cachedAnswer('black holes', 1_000 + 86_400_000)).toBeNull();
});

test('requests are spaced and refused when the queue is long', () => {
  const now = 10_000_000;
  expect(bookSlot(now)).toBe(0);
  expect(bookSlot(now)).toBe(1_100);
  expect(bookSlot(now)).toBe(2_200);
  expect(bookSlot(now)).toBe(3_300);
  expect(bookSlot(now)).toBeNull();
});

test('a spent allowance and a busy service read differently', () => {
  expect(searchFailure({ kind: 'rate_limited', retryAfter: 32, outOfBudget: false }).error).toContain('about 32 seconds');
  expect(searchFailure({ kind: 'rate_limited', retryAfter: null, outOfBudget: true }).error).toContain('used up');
  expect(searchFailure({ kind: 'timeout', retryAfter: null, outOfBudget: false }).status).toBe(504);
});

test('word matching keeps only the topic words, with no search operators', () => {
  expect(questionWords('Why do galaxies spin faster than they should?')).toBe('galaxies spin faster');
  expect(questionWords('cats AND dogs NOT (birds)*')).toBe('cats dogs birds');
  expect(questionWords('what is this')).toBe('what is this');
});

test('a refused try is given back to the daily limit', () => {
  expect(checkRateLimit('refund', 1, 60_000)).toBe(true);
  refundRateLimit('refund');
  expect(checkRateLimit('refund', 1, 60_000)).toBe(true);
  expect(checkRateLimit('refund', 1, 60_000)).toBe(false);
});

test('search counts are kept under scrambled codes that change daily', () => {
  const day = new Date('2026-12-29T12:00:00Z');
  const a = scramble('ip', '203.0.113.7', 'secret', day);
  expect(a).toMatch(/^ip:[0-9a-f]{24}$/);
  expect(a).not.toContain('203.0.113.7');
  expect(scramble('ip', '203.0.113.7', 'secret', day)).toBe(a);
  expect(scramble('ip', '203.0.113.7', 'secret', new Date('2026-12-30T12:00:00Z'))).not.toBe(a);
  expect(scramble('u', '203.0.113.7', 'secret', day)).not.toBe(a);
});

test('without a database, limits fall back to memory: per account, per network and for everyone', async () => {
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const warn = console.warn; console.warn = () => {};
  try {
    for (let i = 0; i < DAILY_SEARCHES.anonymous; i++) expect((await takeSearch(null, '198.51.100.1')).result).toBe('ok');
    expect((await takeSearch(null, '198.51.100.1')).result).toBe('ip'); // signed out: used up
    const turn = await takeSearch('user-1', '198.51.100.2');
    expect(turn.result).toBe('ok');
    await returnSearch(turn);
    expect((await takeSearch('user-1', '198.51.100.2')).result).toBe('ok'); // a refunded try doesn't count
    // signing out after searching while signed in doesn't give a fresh allowance
    for (let i = 0; i < DAILY_SEARCHES.anonymous; i++) await takeSearch('user-2', '198.51.100.3');
    expect((await takeSearch(null, '198.51.100.3')).result).toBe('ip');
  } finally { console.warn = warn; }
  expect(limitMessage('everyone')).toContain('everyone together');
  expect(limitMessage('user')).toContain('midnight UTC');
});
