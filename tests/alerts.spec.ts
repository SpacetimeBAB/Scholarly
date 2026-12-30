import { expect, test } from '@playwright/test';
import { onRequestError } from '../src/instrumentation';
import { sendErrorAlert } from '../src/lib/alerts/errorAlert';

type Sent = { headers: Record<string, string>; body: { to: string[]; subject: string; text: string } };

async function capture(key: string | undefined, run: () => void | Promise<void>): Promise<Sent[]> {
  const sent: Sent[] = [];
  const realFetch = globalThis.fetch;
  const realKey = process.env.RESEND_API_KEY;
  if (key) process.env.RESEND_API_KEY = key;
  else delete process.env.RESEND_API_KEY;
  globalThis.fetch = async (_url, init) => {
    sent.push({ headers: init?.headers as Sent['headers'], body: JSON.parse(String(init?.body)) });
    return new Response('{}');
  };
  try {
    await run();
  } finally {
    globalThis.fetch = realFetch;
    if (realKey) process.env.RESEND_API_KEY = realKey;
    else delete process.env.RESEND_API_KEY;
  }
  return sent;
}

test('sends nothing without a key', async () => {
  expect(await capture(undefined, () => sendErrorAlert('/x', 'Error'))).toEqual([]);
});

test('an alert carries no address, query or error message', async () => {
  const sent = await capture('test-key', () => onRequestError(
    new TypeError('student@example.com failed'),
    { path: '/p/secret-token?q=private', method: 'GET', headers: { cookie: 'session' } },
    { routerKind: 'App Router', routePath: '/p/[token]', routeType: 'render', renderSource: 'server-rendering', revalidateReason: undefined },
  ));
  expect(sent).toHaveLength(1);
  expect(sent[0].body.to).toEqual(['help@bescholarly.org']);
  expect(sent[0].body.subject).toContain('TypeError at /p/[token]');
  expect(JSON.stringify(sent[0])).not.toMatch(/student@|secret-token|private|session/);
});

test('Vercel is asked to keep running until the email is sent', async () => {
  const held: Promise<unknown>[] = [];
  const context = Symbol.for('@vercel/request-context');
  const globals = globalThis as unknown as Record<symbol, unknown>;
  globals[context] = { get: () => ({ waitUntil: (promise: Promise<unknown>) => held.push(promise) }) };
  try {
    await capture('test-key', () => onRequestError(
      new Error('x'),
      { path: '/x', method: 'GET', headers: {} },
      { routerKind: 'App Router', routePath: '/x', routeType: 'render', renderSource: 'server-rendering', revalidateReason: undefined },
    ));
  } finally {
    delete globals[context];
  }
  expect(held).toHaveLength(1);
});

test('one key per hour, so a flood of errors sends one email', async () => {
  const at = (time: string) => sendErrorAlert('/x', 'Error', 'crash', new Date(time));
  const sent = await capture('test-key', async () => {
    await at('2027-01-01T10:05:00Z');
    await at('2027-01-01T10:55:00Z');
    await at('2027-01-01T11:00:00Z');
  });
  const keys = sent.map((mail) => mail.headers['Idempotency-Key']);
  expect(keys[0]).toBe(keys[1]);
  expect(keys[2]).not.toBe(keys[0]);
  // Resend only accepts a repeated key quietly when the email is the same
  expect(sent[0].body).toEqual(sent[1].body);
});
