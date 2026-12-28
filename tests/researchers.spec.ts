import { EXAMPLE, addAboveSignOff, blanksIn, copiesExample, insertTitle, promisesPdf, suggestSubject } from '../src/features/researchers/compose';
import { emailFromNsf, emailFromPapers, universityDomain } from '../src/lib/researchers/email';
import { test, expect } from '@playwright/test';
import { MAX_MILES, MIN_MILES, arcPoints, circleRing, gmailComposeUrl, groupByUniversity, initials, kmFromMiles, miles, talkingPoints, tileWarning, touchesArea, verifiedRecently } from '../src/features/researchers/helpers';
import { isEmailAddress, rawMessage } from '../src/features/researchers/gmailSend';
import { buildCsp } from '../src/lib/security/csp';
import { settleBatches } from '../src/lib/recommendations/batches';
import { authorMergeKeys, topicFilterForInterest } from '../src/lib/recommendations/matching';
import { toAuthorCard, toAuthorMatches } from '../src/lib/recommendations/authors';
import { openAlexFailureResponse } from '../src/lib/openalex/client';
import { checkRateLimit } from '../src/lib/rate-limit';
import { isRemoved } from '../src/lib/removed';
import type { ResearcherSummary } from '../src/lib/recommendations/types';

const person = (id: string, instId: string): ResearcherSummary => ({
  id, name: id, institution: { id: instId, name: instId, lat: 1, lng: 2 }, topics: [], matchScore: 1, matchReasons: [], distanceKm: 10, recentWorks: 1, affiliationLastSeenYear: 2025,
});

test('the Gmail link carries the draft exactly and leaves out empty fields', () => {
  const url = new URL(gmailComposeUrl({ to: ' ada@example.edu ', subject: 'A & B?', body: 'Hello,\nI read "C++ #1" + more.' }));
  expect(url.origin + url.pathname).toBe('https://mail.google.com/mail/');
  expect(Object.fromEntries(url.searchParams)).toEqual({ view: 'cm', fs: '1', to: 'ada@example.edu', su: 'A & B?', body: 'Hello,\nI read "C++ #1" + more.' });
  expect([...new URL(gmailComposeUrl({ to: '', subject: '', body: 'Hi' })).searchParams.keys()]).toEqual(['view', 'fs', 'body']);
});

test('the sent email keeps every character and takes only one address', () => {
  const read = (raw: string) => Buffer.from(raw, 'base64url').toString('utf8');
  const subject = 'Question about Schrödinger’s cat, from a high school student 🐈‍⬛ and a longer tail';
  const sent = read(rawMessage({ to: ' ada@example.edu ', subject, body: 'Hello,\nI read “it”.' }));
  const [head, body] = sent.split('\r\n\r\n');
  expect(head).toContain('To: ada@example.edu\r\n');
  const words = [...head.matchAll(/=\?UTF-8\?B\?([^?]+)\?=/g)];
  expect(words.map((w) => Buffer.from(w[1], 'base64').toString('utf8')).join('')).toBe(subject);
  expect(Math.max(...head.split('\r\n').map((line) => line.length))).toBeLessThanOrEqual(76);
  expect(Buffer.from(body, 'base64').toString('utf8')).toBe('Hello,\r\nI read “it”.');
  expect(read(rawMessage({ to: 'a@b.co', subject: 'Hi\r\nBcc: x@y.co', body: 'b' }))).not.toContain('\r\nBcc:');
  for (const bad of ['', 'ada', 'a@b.co, c@d.co', 'a@b.co\r\nBcc: c@d.co', 'Ada <a@b.co>']) expect(isEmailAddress(bad)).toBe(false);
});

test('Google is allowed by the page rules only when Gmail sending is on', () => {
  const rules = { nonce: 'n', isDev: false, supabaseUrl: 'https://x.supabase.co' };
  expect(buildCsp(rules)).not.toContain('accounts.google.com');
  expect(buildCsp({ ...rules, gmailSend: true })).toContain("frame-src 'self' blob: https://accounts.google.com/gsi/");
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

test('only records that look like the same person are merged', () => {
  const same = (...names: string[]) => new Set(authorMergeKeys(names.map((name) => ({ name, institutionId: 'I1' })))).size === 1;
  expect(same('José Peña', 'Jorge Acuña')).toBe(false);
  expect(same('王伟', '李娜')).toBe(false);
  expect(same('Иван Петров', 'Анна Смирнова')).toBe(false);
  expect(same('Wei Wang', 'Wen Wang')).toBe(false);
  expect(same('Jürgen Müller', 'J. Muller')).toBe(true);
  expect(same('Wei Wang', 'W. Wang', 'Wei Q. Wang')).toBe(true);
  // An initial that fits two people joins neither of them.
  const [wei, wen, w] = authorMergeKeys(['Wei Wang', 'Wen Wang', 'W. Wang'].map((name) => ({ name, institutionId: 'I1' })));
  expect(new Set([wei, wen, w]).size).toBe(3);
});

test('tileWarning ignores a lost tile but reports a map that cannot load', () => {
  expect(tileWarning(false, 12, 1)).toBe(false); // one tile lost among many
  expect(tileWarning(false, 0, 1)).toBe(false); // the only tile asked for was lost
  expect(tileWarning(false, 0, 4)).toBe(true); // nothing arrived
  expect(tileWarning(true, 0, 0)).toBe(true); // no new requests: keep what we knew
  expect(tileWarning(true, 3, 0)).toBe(false); // tiles are back
});

// Universities are pinned at their campuses, not their city's center
test('university pins sit on campus', async () => {
  const { default: institutions } = await import('../data/openalex-institutions.json', { with: { type: 'json' } });
  const at = (name: string) => institutions.find((institution) => institution.name === name)!;
  expect(at('Florida International University').lat).toBeCloseTo(25.757, 2);
  expect(at('Florida International University').lng).toBeCloseTo(-80.374, 2);
  expect(at('Barry University').lat).toBeCloseTo(25.879, 2);
  expect(at('Columbia University').lat).toBeCloseTo(40.808, 2);
  // Wikidata has this one at another university's town, so it keeps its own city
  expect(at('Universidade Federal de Ouro Preto').lat).toBeCloseTo(-20.39, 1);
});

test('several topics are OR-ed inside one OpenAlex filter', () => {
  expect(topicFilterForInterest({ resolvedTopicIds: ['T1', 'T2'] })).toBe('primary_topic.id:T1|T2');
  expect(topicFilterForInterest({ presetSlug: 'ai-ml' })).toBe('primary_topic.field.id:17');
});

test('a busy service, a slow one, a broken search and an outage read differently', () => {
  const messages = (['rate_limited', 'timeout', 'bad_response', 'upstream_5xx'] as const).map((kind) => openAlexFailureResponse(kind).error);
  expect(new Set(messages).size).toBe(4);
});

test('arcPoints starts and ends on the two places and bows north', () => {
  const from: [number, number] = [-80, 26];
  for (const to of [[-82, 29], [-78, 25], [-80, 28]] as [number, number][]) {
    const points = arcPoints(from, to);
    expect(points[0][0]).toBeCloseTo(from[0]);
    expect(points[0][1]).toBeCloseTo(from[1]);
    expect(points[points.length - 1][0]).toBeCloseTo(to[0]);
    expect(points[points.length - 1][1]).toBeCloseTo(to[1]);
  }
  const level = arcPoints(from, [-78, 26]);
  expect(level[32][1]).toBeGreaterThan(26);
  // Across the date line it takes the short way
  expect(Math.max(...arcPoints([179, 0], [-179, 0]).map(([lng]) => lng))).toBeCloseTo(181);
});

test('name search puts the most cited first and picks the university they have been at longest', () => {
  const matches = toAuthorMatches([
    { id: 'https://openalex.org/A1', display_name: 'Ana Ruiz', cited_by_count: 0, works_count: 1 },
    { id: 'https://openalex.org/A2', display_name: 'Ana Ruiz', hint: 'MIT, USA', cited_by_count: 90, works_count: 40 },
    { id: 'https://openalex.org/W3', display_name: 'Not an author' },
  ]);
  expect(matches.map((m) => [m.id, m.affiliation])).toEqual([['A2', 'MIT, USA'], ['A1', '']]);
  const card = toAuthorCard({
    last_known_institutions: [{ id: 'I9', display_name: 'A lab' }, { id: 'I1', display_name: 'One' }, { id: 'I2', display_name: 'Two' }],
    affiliations: [{ institution: { id: 'I1' }, years: [2026] }, { institution: { id: 'I2' }, years: [2025, 2024] }],
  }, [{ id: 'I1', name: 'One', lat: 1, lng: 1, works_count: 5 }, { id: 'I2', name: 'Two', lat: 2, lng: 3, works_count: 1 }]);
  expect(card.institution).toEqual({ id: 'I2', name: 'Two', lat: 2, lng: 3 });
  expect(card.affiliationLastSeenYear).toBe(2025);
  expect(toAuthorCard({}, []).institution).toBeNull();
});

test('someone on the removal list is not suggested by name', () => {
  const found = toAuthorMatches([{ id: 'https://openalex.org/A1', display_name: 'Ada Ray' }, { id: 'https://openalex.org/A2', display_name: 'Bo Diaz' }], new Set(['A1']));
  expect(found.map((a) => a.id)).toEqual(['A2']);
  expect(isRemoved('https://openalex.org/a1', new Set(['A1']))).toBe(true);
  expect(isRemoved(null, new Set(['A1']))).toBe(false);
});

test('an email is only taken when it is theirs and at their university', () => {
  expect(universityDomain('https://www.cs.ufl.edu/')).toBe('ufl.edu');
  expect(universityDomain('https://www.ox.ac.uk')).toBe('ox.ac.uk');
  expect(universityDomain(null)).toBeNull();
  const work = (line: string) => [{ publication_year: 2025, authorships: [{ author: { id: 'https://openalex.org/A1' }, raw_affiliation_strings: [line] }] }];
  const from = (line: string) => emailFromPapers(work(line), 'A1', 'Ada M. Ray', 'ufl.edu')?.email ?? null;
  expect(from('Physics, UF. Electronic address: aray@phys.ufl.edu.')).toBe('aray@phys.ufl.edu');
  expect(from('Physics, UF. aray@old.edu')).toBeNull(); // an old employer
  expect(from('Physics, UF. office@ufl.edu')).toBeNull(); // not a person
  expect(from('Physics, UF. aray@notufl.edu')).toBeNull();
  expect(emailFromPapers(work('aray@ufl.edu'), 'A2', 'Ada Ray', 'ufl.edu')).toBeNull(); // another author's line
  expect(from('Physics, UF. Corresponding author: bob.ray@ufl.edu')).toBeNull(); // a namesake or co-author
  expect(from('Physics, UF. bray@ufl.edu')).toBeNull();
  // only papers from the last five years
  const dated = (year: number) => emailFromPapers([{ ...work('aray@ufl.edu')[0], publication_year: year }], 'A1', 'Ada Ray', 'ufl.edu', new Date('2026-12-28'));
  expect(dated(2021)?.year).toBe(2021);
  expect(dated(2020)).toBeNull();
  for (const theirs of ['ada.ray', 'ray.ada', 'mray', 'ray', 'ada.ray2']) expect(from(`UF. ${theirs}@ufl.edu`)).toBe(`${theirs}@ufl.edu`);
});

test('an NSF address needs the full name and the university domain, and only one of them', () => {
  const award = (piEmail: string, piFirstName = 'Ada') => ({ piFirstName, piLastName: 'Ray', piEmail, startDate: '09/01/2024' });
  expect(emailFromNsf([award('ada.ray@ufl.edu')], 'Ada Ray', 'ufl.edu')).toEqual({ email: 'ada.ray@ufl.edu', source: 'nsf', year: 2024 });
  expect(emailFromNsf([award('ada.ray@mit.edu')], 'Ada Ray', 'ufl.edu')).toBeNull();
  expect(emailFromNsf([award('al.ray@ufl.edu', 'Al')], 'Ada Ray', 'ufl.edu')).toBeNull();
  expect(emailFromNsf([award('ada.ray@ufl.edu'), award('ray2@ufl.edu')], 'Ada Ray', 'ufl.edu')).toBeNull();
  expect(emailFromNsf([{ coPDPI: ['Ada Ray ada@ufl.edu'], startDate: '09/01/2024' }], 'Ada Ray', 'ufl.edu')?.email).toBe('ada@ufl.edu');
  expect(emailFromNsf([{ ...award('ada.ray@ufl.edu'), startDate: '09/01/2015' }], 'Ada Ray', 'ufl.edu')).toBeNull(); // too old
});

test('the suggested subject, paper titles, old blanks and profile sentence', () => {
  const paper = { id: 'W1', title: 'Bending light', year: 2025, venue: null, citedBy: 0 };
  expect(suggestSubject(undefined)).toBe('High school student: a question about your research');
  // only the title goes in, where the cursor is
  expect(insertTitle('', paper, 0)).toBe('“Bending light” (2025)');
  expect(insertTitle('I read today.', paper, 6)).toBe('I read “Bending light” (2025) today.');
  expect(insertTitle('I read it.', paper, 7, 9)).toBe('I read “Bending light” (2025).');
  expect(blanksIn('My name is [your name].')).toHaveLength(1);
  expect(blanksIn('As shown in [1] and [2].')).toEqual([]);
  const draft = 'Dear Dr. Ray,\n\nHello.\n\nThank you for your time,\nSam';
  expect(addAboveSignOff(draft, 'My profile.')).toContain('My profile.\n\nThank you for your time,');
  expect(addAboveSignOff('Hello', 'My profile.')).toBe('Hello\n\nMy profile.');
  expect(promisesPdf('I’ve attached my Scholarly profile as a PDF, so you can see.')).toBe(true);
});

test('a copied example sentence is noticed, but greetings, thanks and everyday phrases are not', () => {
  expect(copiesExample(EXAMPLE.body.join('\n\n'))).toBe(true);
  expect(copiesExample('Hello. I HAVE spent two summers logging insects in our school garden!')).toBe(true);
  expect(copiesExample(`${EXAMPLE.greeting}\n\n${EXAMPLE.signOff}\n${EXAMPLE.name}`)).toBe(false);
  expect(copiesExample('My name is Alex, and I am a junior at Hill High School. Would you have 20 minutes to talk? I am free weekdays after school. Thank you for your time.')).toBe(false);
  expect(copiesExample('')).toBe(false);
});
