import { test, expect } from '@playwright/test';
import { isReaderHost, pickReadablePdf, toArxivPdf } from '../src/lib/papers/reader';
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
