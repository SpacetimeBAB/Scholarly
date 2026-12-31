import { test, expect } from '@playwright/test';
import { checkRateLimit, refundRateLimit } from '../src/lib/rate-limit';
import { ANONYMOUS_DAILY_SEARCHES, limitMessage, returnSearch, networkOf, scramble, takeSearch, DAILY_SEARCHES } from '../src/lib/papers/searchUsage';
import { bookSlot, cachedAnswer, cleanQuestion, keepAnswer, questionWords, searchFailure } from '../src/lib/papers/semantic';
import { alreadySearched, rememberSearch } from '../src/lib/papers/searchedPages';
import { localReset } from '../src/lib/resetTime';
import { slimWorks } from '../src/lib/papers/searchPage';
import { mapWork } from '../src/lib/papers/mapper';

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

test('IPv6 addresses count by their /64, so one home or school is one network', () => {
  expect(networkOf('203.0.113.7')).toBe('203.0.113.7');
  expect(networkOf('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:1:2');
  expect(networkOf('2001:DB8:1:2::5')).toBe('2001:db8:1:2');
  expect(networkOf('2001:db8::1')).toBe('2001:db8:0:0');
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

test('without a database, limits fall back to memory: per account and per network, with no cap for the whole site', async () => {
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const warn = console.warn; console.warn = () => {};
  try {
    for (let i = 0; i < DAILY_SEARCHES.anonymous; i++) expect((await takeSearch(null, '198.51.100.1')).result).toBe('ok');
    expect((await takeSearch(null, '198.51.100.1')).result).toBe('ip'); // signed out: used up
    const turn = await takeSearch('user-1', '198.51.100.2');
    expect(turn.result).toBe('ok');
    await returnSearch(turn);
    expect((await takeSearch('user-1', '198.51.100.2')).result).toBe('ok'); // a refunded try doesn't count
    // a whole class on one network: signed-in students each keep their own full allowance
    for (let student = 0; student < 3; student++) {
      for (let i = 0; i < DAILY_SEARCHES.account; i++) expect((await takeSearch(`class-${student}`, '198.51.100.3')).result).toBe('ok');
      expect((await takeSearch(`class-${student}`, '198.51.100.3')).result).toBe('user');
    }
    // and signed-in searches don't use up the signed-out allowance of that network
    expect((await takeSearch(null, '198.51.100.3')).result).toBe('ok');
    // all signed-out visitors share one pool, so bots on many networks can't empty the site
    let signedOut = 0;
    for (let n = 0; ; n++) {
      const turn = await takeSearch(null, `10.${Math.floor(n / 250)}.${n % 250}.1`);
      if (turn.result !== 'ok') { expect(turn.result).toBe('anonymous'); break; }
      signedOut += 1;
    }
    expect(signedOut).toBeLessThanOrEqual(ANONYMOUS_DAILY_SEARCHES);
    expect((await takeSearch('class-0-again', '203.0.113.99')).result).toBe('ok'); // signed-in students still get through
  } finally { console.warn = warn; }
  expect(limitMessage('user')).toContain('midnight UTC');
});

test('the Papers search bar has its own daily count, per account and per network', async () => {
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const warn = console.warn; console.warn = () => {};
  try {
    for (let i = 0; i < DAILY_SEARCHES.account; i++) expect((await takeSearch('two-boxes', '192.0.2.1', 'papers')).result).toBe('ok');
    expect((await takeSearch('two-boxes', '192.0.2.1', 'papers')).result).toBe('user');
    expect((await takeSearch('two-boxes', '192.0.2.1')).result).toBe('ok'); // the question box still has its own
  } finally { console.warn = warn; }
});

test('a page of results already fetched is not counted again for a day', () => {
  rememberSearch('gene editing', 1, 0);
  expect(alreadySearched('gene editing', 1, 1000)).toBe(true);
  expect(alreadySearched('gene editing', 2, 1000)).toBe(false);
  expect(alreadySearched('gene editing', 1, 86_400_001)).toBe(false);
});

test('a kept search page stays small however many authors a paper has', () => {
  const authorships = Array.from({ length: 100 }, (_, i) => ({ author: { display_name: `Author ${i}` } }));
  const [work] = slimWorks([{ id: 'W1', authorships }]);
  expect(work.authorships).toHaveLength(3);
  expect(mapWork(work).authors).toBe('Author 0, Author 1, Author 2');
});

test('the reset time is given on the student’s own clock', () => {
  const now = new Date('2026-12-30T04:00:00Z');
  expect(localReset('They reset at midnight UTC.', now, 'America/New_York')).toBe('They reset at 7:00 PM.');
  expect(localReset('It resets at midnight UTC.', now, 'Asia/Kolkata')).toBe('It resets at 5:30 AM.');
});

