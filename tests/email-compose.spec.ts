import { test, expect } from '@playwright/test';
import { buildDraft, buildGmailRaw, buildMailto, isValidEmail } from '../src/lib/email/compose';

const input = { studentName: 'Ana', studentContext: 'a high school junior', researcherName: 'Jane Smith', paperTitle: 'Early dark energy', paperYear: 2023, interest: 'cosmology', reason: 'I built a telescope last year.' };

test('draft mentions the chosen paper, the researcher and the student', () => {
  const { subject, body } = buildDraft(input);
  expect(subject).toContain('Early dark energy');
  expect(body).toContain('Dear Jane Smith,');
  expect(body).toContain('"Early dark energy" (2023)');
  expect(body).toContain('I built a telescope last year.');
  expect(body.endsWith('Ana')).toBe(true);
});

test('draft without a paper still reads naturally', () => {
  const { subject, body } = buildDraft({ ...input, paperTitle: null, paperYear: null });
  expect(subject).toBe('A student interested in cosmology');
  expect(body).toContain('came across your work');
});

test('email validation', () => {
  expect(isValidEmail('prof@university.edu')).toBe(true);
  for (const bad of ['', 'a@b', 'no at.com', 'a@b.c\nBcc: x@y.com', '<x@y.com>']) expect(isValidEmail(bad), bad).toBe(false);
});

test('gmail raw message decodes to valid headers and body', () => {
  const raw = buildGmailRaw('prof@university.edu', 'Pregunta sobre tu artículo', 'Hola\nGracias');
  const decoded = Buffer.from(raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  expect(decoded).toContain('To: prof@university.edu');
  expect(decoded).toMatch(/Subject: =\?UTF-8\?B\?.+\?=/);
  const encodedBody = decoded.split('\r\n\r\n')[1];
  expect(Buffer.from(encodedBody, 'base64').toString('utf8')).toBe('Hola\r\nGracias');
  expect(raw).not.toMatch(/[+/=]/);
});

test('header injection is rejected', () => {
  expect(() => buildGmailRaw('prof@university.edu', 'Hi\r\nBcc: victim@x.com', 'x')).toThrow();
  expect(() => buildGmailRaw('prof@university.edu\r\nBcc: v@x.com', 'Hi', 'x')).toThrow();
});

test('mailto link encodes the pieces', () => {
  expect(buildMailto('prof@u.edu', 'A & B', 'line1\nline2')).toBe('mailto:prof%40u.edu?subject=A%20%26%20B&body=line1%0Aline2');
});
