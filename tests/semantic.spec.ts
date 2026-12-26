import { test, expect } from '@playwright/test';
import { checkRateLimit, refundRateLimit } from '../src/lib/rate-limit';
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
