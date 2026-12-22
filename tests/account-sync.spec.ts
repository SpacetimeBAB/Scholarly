// Account saving in the real pages: a signed-in student's areas and draft follow them to a new browser. Supabase is faked.
import { test, expect, type Page } from '@playwright/test';
import { VOCABULARY } from '../src/features/home/vocabulary';

test.use({ storageState: { cookies: [], origins: [] } });

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const user = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'student@example.com' };
const session = { access_token: `${part({ alg: 'HS256' })}.${part({ sub: 'u1', exp: 4102444800 })}.sig`, refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
type Row = { content: Record<string, unknown>; updated_at: string };

// Signs the browser in; `rows` stands in for the student_saves table and can be shared between browsers.
async function signedIn(page: Page, rows: Map<string, Row>) {
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0];
  await page.addInitScript((cookie) => { document.cookie = cookie; }, `sb-${ref}-auth-token=base64-${part(session)}; path=/`);
  await page.route((url) => url.pathname.startsWith('/auth/v1/'), (route) => route.fulfill({ headers: cors, json: user }));
  await page.route((url) => url.pathname === '/rest/v1/profiles', (route) => route.fulfill({ status: route.request().method() === 'GET' ? 200 : 204, headers: cors, json: [{ has_completed_onboarding: true }] }));
  await page.route((url) => url.pathname === '/rest/v1/student_saves', (route) => {
    const request = route.request();
    const query = new URL(request.url()).searchParams;
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const body = request.method() === 'GET' ? null : request.postDataJSON();
    const kind = body?.kind ?? query.get('kind')!.slice(3);
    const row = rows.get(kind);
    if (request.method() === 'GET') return route.fulfill({ headers: cors, json: row ? [row] : [] });
    if (request.method() === 'PATCH' && query.get('updated_at') !== `eq.${row?.updated_at}`) return route.fulfill({ headers: cors, json: [] });
    rows.set(kind, { content: body.content, updated_at: body.updated_at });
    return route.fulfill({ headers: cors, json: [{ updated_at: body.updated_at }] });
  });
}

const paperRow = (name: string, abstract: string): Row => ({
  updated_at: '2026-01-01T00:00:00.000Z',
  content: { profile: { field: 'Physics', name, goal: 'the sky', affiliations: [{ id: 'first', school: '', detail: '' }], abstract, keywords: [], skills: [], projects: [], references: [], published: null }, figures: [] },
});

test('a draft typed signed in is on the account and appears in a new browser', async ({ page, browser }) => {
  const rows = new Map<string, Row>();
  await signedIn(page, rows);
  await page.goto('/profile');
  await page.getByRole('textbox', { name: 'Abstract' }).fill('I measure shadows.');
  await expect(page.getByText('Saved to your account.')).toBeVisible();
  await expect.poll(() => JSON.stringify(rows.get('paper')?.content)).toContain('I measure shadows.');

  const other = await (await browser.newContext()).newPage();
  await signedIn(other, rows);
  await other.goto('/profile');
  await expect(other.getByRole('textbox', { name: 'Abstract' })).toHaveValue('I measure shadows.');
  await other.context().close();
});

test('areas saved on the account show up on a new browser', async ({ page }) => {
  const rows = new Map<string, Row>([['research', { updated_at: '2026-01-01T00:00:00.000Z', content: { onboarded: true, interests: [{ id: 'physics/optics', field: 'Physics', subfield: 'Optics', label: 'Optics' }], activeId: 'physics/optics', note: '' } }]]);
  await signedIn(page, rows);
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: /Optics/ }).first()).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('two different drafts: the student picks one and the other is backed up', async ({ page }) => {
  const rows = new Map<string, Row>([['paper', paperRow('Account Ada', 'Written on the laptop.')]]);
  await signedIn(page, rows);
  await page.addInitScript((value) => {
    if (!window.localStorage.getItem('scholarly.profile.v1:u1')) window.localStorage.setItem('scholarly.profile.v1:u1', value);
  }, JSON.stringify({ ...(paperRow('Device Ada', 'Written on the phone.').content.profile as object) }));
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Which draft do you want to keep?' })).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${page.viewportSize()!.width}.png`, animations: 'disabled' });
  await page.getByRole('button', { name: 'Keep the one on your account' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('textbox', { name: 'Abstract' })).toHaveValue('Written on the laptop.');
  expect(await page.evaluate(() => window.localStorage.getItem('scholarly.profile.backup.v1:u1'))).toContain('Written on the phone.');
});

test('Home picks its words from the areas saved on the account', async ({ page }) => {
  const rows = new Map<string, Row>([['research', { updated_at: '2026-01-01T00:00:00.000Z', content: { onboarded: true, interests: [{ id: 'biology/genetics', field: 'Biology', subfield: 'Genetics', label: 'Genetics' }], activeId: 'biology/genetics', note: '' } }]]);
  await signedIn(page, rows);
  await page.route((url) => url.pathname === '/rest/v1/progress_events', (route) =>
    route.fulfill({ status: route.request().method() === 'GET' ? 200 : 201, headers: cors, json: [] }));
  await page.goto('/');
  // Signing in itself deciphers a few words; they should come from the Biology list.
  const words = page.locator('[data-word]');
  await expect.poll(() => words.count()).toBeGreaterThan(0);
  await expect.poll(async () => {
    const shown = await words.allTextContents();
    const biology = VOCABULARY.biology.map((w) => w.toLowerCase());
    return shown.filter((w) => biology.includes(w.toLowerCase())).length;
  }).toBeGreaterThan(0);
});
