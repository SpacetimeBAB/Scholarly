import { test, expect } from '@playwright/test';
import { parseArxivId } from '../src/lib/papers/arxiv';

const parse = (path: string) => parseArxivId(path.split('/'));

test('new-style IDs, with and without a version or .pdf ending', () => {
  expect(parse('2501.12345')).toEqual({ id: '2501.12345', versioned: '2501.12345' });
  expect(parse('2501.12345v2')).toEqual({ id: '2501.12345', versioned: '2501.12345v2' });
  expect(parse('2501.12345v2.pdf')).toEqual({ id: '2501.12345', versioned: '2501.12345v2' });
  expect(parse('0704.0001')).toEqual({ id: '0704.0001', versioned: '0704.0001' });
});

test('old-style IDs, with the subject class dropped', () => {
  expect(parse('hep-th/9901001')).toEqual({ id: 'hep-th/9901001', versioned: 'hep-th/9901001' });
  expect(parse('math.GT/0309136v1')).toEqual({ id: 'math/0309136', versioned: 'math/0309136v1' });
});

test('anything else is refused', () => {
  for (const bad of ['', 'hello', '2513.12345', '2501.123', '2501.12345v0', '2501.12345/extra', '../etc/passwd', '2501.12345|x', 'hep-th/99', 'W2626778328']) {
    expect(parse(bad), bad).toBeNull();
  }
});
