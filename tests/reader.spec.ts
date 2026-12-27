import { test, expect } from '@playwright/test';
import { wordText } from '../src/features/home/place';
import { MAX_WORDS } from '../src/features/home/vocabulary';
import { isReaderHost, pickReadablePdf, readablePdfs, toArxivPdf } from '../src/lib/papers/reader';
import { isTerm } from '../src/storage/preferences';
import { mix, signalsOf } from '../src/lib/papers/recommend';
import { buildCsp } from '../src/lib/security/csp';

test('arXiv abstract links become PDF links', () => {
  expect(toArxivPdf('https://arxiv.org/abs/2101.00001')).toBe('https://arxiv.org/pdf/2101.00001');
  expect(toArxivPdf('https://example.com/abs/1')).toBe('https://example.com/abs/1');
});

test('only allowlisted https hosts can be shown in the reader', () => {
  expect(isReaderHost('https://arxiv.org/pdf/2101.00001')).toBe(true);
  expect(isReaderHost('http://arxiv.org/pdf/2101.00001')).toBe(false);
  expect(isReaderHost('https://evil.example.com/paper.pdf')).toBe(false);
  expect(isReaderHost('https://arxiv.org.evil.example.com/paper.pdf')).toBe(false);
  expect(isReaderHost('not a url')).toBe(false);
});

test('pickReadablePdf prefers an allowed open-access host and returns null otherwise', () => {
  expect(pickReadablePdf({ locations: [{ landing_page_url: 'https://publisher.example/paper', pdf_url: 'https://publisher.example/paper.pdf' }, { landing_page_url: 'https://arxiv.org/abs/2101.00001' }] }))
    .toBe('https://arxiv.org/pdf/2101.00001');
  expect(pickReadablePdf({ locations: [{ pdf_url: 'https://publisher.example/paper.pdf' }], open_access: { oa_url: 'https://publisher.example/oa' } })).toBeNull();
  expect(pickReadablePdf({})).toBeNull();
});

test('CSP keeps frames and plugins locked except where the reader needs them', () => {
  const base = { nonce: 'n', isDev: false, supabaseUrl: 'https://x.supabase.co' };
  const normal = buildCsp(base);
  expect(normal).toContain("frame-ancestors 'none'");
  expect(normal).toContain("object-src 'none'");
  const reader = buildCsp({ ...base, frameAncestors: "'self'", objectSrc: "'self'" });
  expect(reader).toContain("frame-ancestors 'self'");
  expect(reader).toContain("object-src 'self'");
});

test('screened preprint servers can be shown, look-alikes and unscreened sites cannot', () => {
  for (const host of ['chemrxiv.org', 'www.researchsquare.com', 'assets-eu.researchsquare.com', 'www.preprints.org', 'www.techrxiv.org', 'essopenarchive.org', 'eartharxiv.org', 'engrxiv.org', 'eprint.iacr.org', 'mpra.ub.uni-muenchen.de']) {
    expect(isReaderHost(`https://${host}/paper.pdf`)).toBe(true);
    expect(isReaderHost(`http://${host}/paper.pdf`)).toBe(false);
    expect(isReaderHost(`https://${host}.evil.example.com/paper.pdf`)).toBe(false);
  }
  expect(isReaderHost('https://vixra.org/pdf/1.pdf')).toBe(false);
});

test('every allowed copy is tried, arXiv first', () => {
  expect(readablePdfs({ locations: [{ pdf_url: 'https://zenodo.org/p.pdf' }, { landing_page_url: 'https://arxiv.org/abs/2101.00001' }] }))
    .toEqual(['https://arxiv.org/pdf/2101.00001', 'https://zenodo.org/p.pdf']);
});

test('a term explained in a paper comes first and is never shown a third time', () => {
  const learned = ['black holes'];
  const words = Array.from({ length: MAX_WORDS }, (_, rank) => wordText('physics', rank, learned));
  expect(words[0]).toBe('black holes');
  expect(words.filter((word) => word === 'black holes')).toHaveLength(1);
  expect(isTerm('dark matter')).toBe(true);
  expect(isTerm('a whole long sentence that was highlighted')).toBe(false);
});

test('recommendations take turns between signals and never repeat a paper', () => {
  const paper = (id: string, why?: string) => ({ id, why, title: id, year: 2025, authors: '', abstract: '', links: {}, citedBy: 0, interestMatch: 0 });
  const mixed = mix([[paper('W1', 'read'), paper('W2', 'read')], [paper('W1'), paper('W3'), paper('W4')]], ['W4']);
  expect(mixed.map((p) => [p.id, p.why])).toEqual([['W1', 'read'], ['W2', 'read'], ['W3', undefined]]);
});

test('only well-formed signals are sent on to OpenAlex', () => {
  expect(signalsOf({ area: 'x' })).toBeNull();
  const signals = signalsOf({ area: 'Physics', reads: [{ id: 'bad', title: 't' }, { id: 'W5', title: 't' }], words: [{ word: 'dark,|matter', from: 'profile' }], seen: ['W1', 'nope'] });
  expect(signals).toEqual({ area: 'Physics', reads: [{ id: 'W5', title: 't' }], words: [{ word: 'dark matter', from: 'profile' }], seen: ['W1'] });
});
