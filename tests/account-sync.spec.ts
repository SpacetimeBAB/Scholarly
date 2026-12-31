// Account saving in the real pages: a signed-in student's areas and draft follow them to a new browser. Supabase is faked.
import { test, expect, type Page } from '@playwright/test';
import { VOCABULARY } from '../src/features/home/vocabulary';
import { publish, readProfile } from '../src/storage/profile';

test.use({ storageState: { cookies: [], origins: [] } });

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const user = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'student@example.com', user_metadata: { age_ok: true, terms_ok: '2026-12-28T00:00:00.000Z' } };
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

const researchRow = (): Row => ({ updated_at: '2026-01-01T00:00:00.000Z', content: { onboarded: true, interests: [{ id: 'physics/optics', field: 'Physics', subfield: 'Optics', label: 'Optics' }], activeId: 'physics/optics', note: '' } });

const paperRow = (name: string, abstract: string): Row => ({
  updated_at: '2026-01-01T00:00:00.000Z',
  content: { profile: { field: 'Physics', name, goal: 'the sky', affiliations: [{ id: 'first', school: '', detail: '' }], abstract, keywords: [], skills: [], projects: [], references: [], published: null }, figures: [] },
});

test('a draft typed signed in is on the account and appears in a new browser', async ({ page, browser }) => {
  const rows = new Map<string, Row>([['research', researchRow()]]);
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
  const rows = new Map<string, Row>([['research', researchRow()], ['paper', paperRow('Account Ada', 'Written on the laptop.')]]);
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

test('a signed-out visitor to the profile is sent to log in; a share link is not', async ({ page }) => {
  await page.route((url) => url.pathname.startsWith('/auth/v1/'), (route) => route.fulfill({ headers: cors, json: {} }));
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/login\?next=\/profile$/);
  await page.goto(`/p/${'0'.repeat(32)}`);
  await expect(page).toHaveURL(/\/p\//);
});

test('signed-out visitors must pick an area and are not invited to a profile', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page.getByRole('button', { name: 'Skip' })).toBeHidden();
  await page.getByRole('button', { name: 'Physics', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('dialog').locator('section button').first().click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'No thanks' }).click();
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
});

test('a picture shows that it is saving, and says so when it cannot', async ({ page }) => {
  const rows = new Map<string, Row>([['research', researchRow()]]);
  await signedIn(page, rows);
  await page.goto('/profile');
  await expect(page.getByText('+ Add a picture')).toBeVisible();
  await page.route((url) => url.pathname === '/rest/v1/student_saves', (route) =>
    route.request().method() === 'OPTIONS' ? route.fulfill({ status: 204, headers: cors }) : route.fulfill({ status: 400, headers: cors, json: { message: 'no' } }));
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.locator('input[type=file]').setInputFiles({ name: 'plot.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('Saving to your account…').first()).toBeVisible();
  await expect(page.getByText('Couldn’t save this picture to your account.', { exact: false })).toBeVisible();
});

test('the coarse place saved on the account is used on a new browser', async ({ page }) => {
  const rows = new Map<string, Row>([['research', { updated_at: '2026-01-01T00:00:00.000Z', content: { onboarded: true, interests: [{ id: 'physics/optics', field: 'Physics', subfield: 'Optics', label: 'Optics' }], activeId: 'physics/optics', note: '' } }]]);
  await signedIn(page, rows);
  await page.route((url) => url.pathname === '/rest/v1/profiles', (route) =>
    route.fulfill({ headers: cors, json: [{ has_completed_onboarding: true, location_geohash: 'dr5ru', location_label: 'New York, NY' }] }));
  const asked: Array<Record<string, unknown>> = [];
  await page.route((url) => url.pathname === '/api/recommendations', (route) => {
    asked.push(route.request().method() === 'DELETE' ? { removed: true } : route.request().postDataJSON());
    return route.fulfill({ json: { recommendations: [] } });
  });
  // The Dashboard searches projects; forgetting a place still goes to the recommendations endpoint.
  await page.route((url) => url.pathname === '/api/projects', (route) => {
    asked.push(route.request().postDataJSON());
    return route.fulfill({ json: { projects: [], radiusMiles: 300, closeCount: 0, missing: [] } });
  });
  await page.goto('/dashboard');
  await expect(page.getByText('Near: New York, NY')).toBeVisible();
  await expect.poll(() => asked[0]).toMatchObject({ geohash: 'dr5ru', persist: false });
  await page.getByRole('button', { name: 'Change' }).click();
  await expect.poll(() => asked.some((a) => a.removed)).toBe(true);
});

test('a saved place outside the US comes back on a new browser', async ({ page }) => {
  await signedIn(page, new Map([['research', researchRow()]]));
  await page.route((url) => url.pathname === '/rest/v1/profiles', (route) =>
    route.fulfill({ headers: cors, json: [{ has_completed_onboarding: true, location_geohash: 'gcpvj', location_label: 'London, United Kingdom' }] }));
  const asked: Array<Record<string, unknown>> = [];
  await page.route((url) => url.pathname === '/api/recommendations', (route) => {
    asked.push(route.request().postDataJSON());
    return route.fulfill({ json: { recommendations: [] } });
  });
  await page.goto('/dashboard');
  await expect(page.getByText('Near: London, United Kingdom')).toBeVisible();
  await expect.poll(() => asked[0]).toMatchObject({ geohash: 'gcpvj' });
});

const newYork = { geohash: 'dr5ru', label: 'New York, NY' };
const quietSearch = (page: Page) => page.route((url) => url.pathname === '/api/recommendations', (route) =>
  route.fulfill({ status: route.request().method() === 'DELETE' ? 500 : 200, json: { recommendations: [] } }));

test('a place picked signed out moves to the account that takes it', async ({ page }) => {
  await signedIn(page, new Map());
  await quietSearch(page);
  const saved: Array<Record<string, unknown>> = [];
  await page.route((url) => url.pathname === '/rest/v1/profiles', (route) => {
    if (route.request().method() === 'PATCH') saved.push(route.request().postDataJSON());
    return route.fulfill({ status: route.request().method() === 'GET' ? 200 : 204, headers: cors, json: [{ has_completed_onboarding: true, location_geohash: null, location_label: null }] });
  });
  await page.addInitScript((value) => window.localStorage.setItem('scholarly.preferences.v1', value),
    JSON.stringify({ ...researchRow().content, location: newYork }));
  await page.goto('/dashboard');
  await expect.poll(() => saved.find((body) => 'location_geohash' in body)).toMatchObject({ location_geohash: 'dr5ru', location_label: 'New York, NY' });
});

test('a place forgotten while the account could not be reached does not come back', async ({ page }) => {
  await signedIn(page, new Map([['research', researchRow()]]));
  await quietSearch(page);
  await page.route((url) => url.pathname === '/rest/v1/profiles', (route) =>
    route.fulfill({ headers: cors, json: [{ has_completed_onboarding: true, location_geohash: 'dr5ru', location_label: 'New York, NY' }] }));
  await page.goto('/dashboard');
  const failed = page.waitForResponse((response) => response.request().method() === 'DELETE');
  await page.getByRole('button', { name: 'Change' }).click();
  await failed;
  const retried = page.waitForRequest((request) => request.method() === 'DELETE');
  await page.reload();
  await retried;
  await expect(page.getByRole('button', { name: 'Use my location' })).toBeVisible();
  await expect(page.getByText('Near: New York, NY')).toBeHidden();
});

test('an area switched while the first save is still running reaches the account', async ({ page }) => {
  const rows = new Map<string, Row>();
  await signedIn(page, rows);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  let writing = false;
  await page.route((url) => url.pathname === '/rest/v1/student_saves', async (route) => {
    if (route.request().method() === 'POST') { writing = true; await held; }
    return route.fallback();
  });
  const two = researchRow().content;
  (two.interests as object[]).push({ id: 'biology/genetics', field: 'Biology', subfield: 'Genetics', label: 'Genetics' });
  await page.addInitScript((value) => window.localStorage.setItem('scholarly.preferences.v1', value), JSON.stringify(two));
  await page.goto('/dashboard');
  await expect.poll(() => writing).toBe(true);
  await page.getByRole('button', { name: /Optics/ }).first().click();
  await page.getByRole('radio', { name: /Genetics/ }).check();
  release();
  await expect.poll(() => rows.get('research')?.content.activeId).toBe('biology/genetics');
});

test('words typed just before signing out are saved', async ({ page }) => {
  const rows = new Map<string, Row>([['research', researchRow()]]);
  await signedIn(page, rows);
  await page.goto('/profile');
  await page.getByRole('textbox', { name: 'Abstract' }).fill('Last words.');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(JSON.stringify(rows.get('paper')?.content)).toContain('Last words.');
});

test('signing out does not ask the leaving student to pick an area', async ({ page }) => {
  await signedIn(page, new Map([['research', researchRow()]]));
  await quietSearch(page);
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('dialog[open]')) window.sessionStorage.setItem('asked', '1');
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: /Optics/ }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => window.sessionStorage.getItem('asked'))).toBeNull();
});

test('starting over also removes the backup of the other draft', async ({ page }) => {
  const rows = new Map<string, Row>([['research', researchRow()], ['paper', paperRow('Ada', 'Kept.')]]);
  await signedIn(page, rows);
  await page.addInitScript(() => window.localStorage.setItem('scholarly.profile.backup.v1:u1', 'old draft'));
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('button', { name: 'Delete paper' }).click();
  expect(await page.evaluate(() => window.localStorage.getItem('scholarly.profile.backup.v1:u1'))).toBeNull();
});

test('signing out removes the saved work from this browser, and it comes back at the next sign-in', async ({ page }) => {
  const rows = new Map<string, Row>([['research', researchRow()], ['paper', paperRow('Ada', 'Kept.')]]);
  await signedIn(page, rows);
  await page.goto('/profile');
  await expect(page.getByRole('textbox', { name: 'Abstract' })).toHaveValue('Kept.');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/$/);
  const left = () => page.evaluate(() => Object.keys(window.localStorage).filter((k) => /scholarly\.(preferences|profile|sync)\..*:u1/.test(k) && !k.includes('notmine')));
  await expect.poll(left).toEqual([]);
  expect(JSON.stringify(rows.get('paper')?.content)).toContain('Kept.');
  await page.goto('/profile');
  await expect(page.getByRole('textbox', { name: 'Abstract' })).toHaveValue('Kept.');
});

test('a sign-out whose request fails still clears the saved work and its backups', async ({ page }) => {
  await signedIn(page, new Map([['research', researchRow()], ['paper', paperRow('Ada', 'Kept.')]]));
  await page.route((url) => url.pathname === '/auth/v1/logout', (route) => route.fulfill({ status: 500, headers: cors, json: { msg: 'no' } }));
  await page.addInitScript(() => window.localStorage.setItem('scholarly.profile.backup.v1:u1', 'the version not chosen'));
  await page.goto('/profile');
  await expect(page.getByRole('textbox', { name: 'Abstract' })).toHaveValue('Kept.');
  await expect(page.getByText('Saved to your account.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('scholarly.profile.v1:u1'))).toBeNull();
  expect(await page.evaluate(() => window.localStorage.getItem('scholarly.profile.backup.v1:u1'))).toBeNull();
});

test('work the account does not have yet stays in this browser at sign-out', async ({ page }) => {
  await signedIn(page, new Map([['research', researchRow()]]));
  // The paper cannot be saved
  await page.route((url) => url.pathname === '/rest/v1/student_saves', (route) => {
    const request = route.request();
    if (request.method() === 'POST' && request.postDataJSON()?.kind === 'paper') return route.fulfill({ status: 500, headers: cors, json: { message: 'no' } });
    return route.fallback();
  });
  await page.goto('/profile');
  await page.getByRole('textbox', { name: 'Abstract' }).fill('Not saved yet.');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => window.localStorage.getItem('scholarly.profile.v1:u1'))).toContain('Not saved yet.');
});

// Opens one researcher's email draft, with faked search results
async function openDraft(page: Page, found: object | null = null, recentPublications: object[] = []) {
  const institution = { id: 'I1', name: 'MIT', city: 'Cambridge', region: 'MA', country_code: 'US', latitude: 42.36, longitude: -71.09 };
  const researcher = { id: 'A1', name: 'Dr. Ada Ray', institution, topics: ['Optics'], matchScore: 1, matchReasons: ['Optics'], distanceKm: 3, recentWorks: 3, affiliationLastSeenYear: 2026 };
  await page.route((url) => url.pathname === '/api/recommendations', (route) => route.fulfill({ json: { recommendations: [researcher], location: { geohash: 'dr5ru', label: 'New York, NY' } } }));
  await page.route((url) => url.pathname === '/api/researchers/A1', (route) => route.fulfill(recentPublications.length
    ? { json: { worksCount: 2, recentPublications, topPublications: [], links: { openalex: 'https://openalex.org/A1' } } }
    : { status: 500, json: { error: 'no' } }));
  await page.route((url) => url.pathname === '/api/researchers/A1/email', (route) => route.fulfill({ json: { found } }));
  await page.route((url) => url.pathname === '/rest/v1/profiles', (route) =>
    route.fulfill({ headers: cors, json: [{ has_completed_onboarding: true, location_geohash: 'dr5ru', location_label: 'New York, NY' }] }));
  await page.goto('/researchers');
  await page.getByText('Dr. Ada Ray').first().click();
  await page.getByRole('button', { name: /draft/i }).click();
}

test('an email draft is saved to the account, reopens in a new browser, and can be deleted', async ({ page, browser }) => {
  const rows = new Map<string, Row>([['research', researchRow()]]);
  await signedIn(page, rows);
  await openDraft(page);
  await page.getByRole('textbox', { name: 'Your message' }).fill('Hello Dr. Ray.');
  await expect.poll(() => JSON.stringify(rows.get('research')?.content)).toContain('Hello Dr. Ray.');

  const other = await (await browser.newContext()).newPage();
  await signedIn(other, rows);
  await openDraft(other);
  await expect(other.getByRole('textbox', { name: 'Your message' })).toHaveValue('Hello Dr. Ray.');
  if (process.env.SHOT) for (const [width, height] of [[1280, 800], [820, 1180], [390, 844]]) {
    await other.setViewportSize({ width, height });
    await other.screenshot({ path: `${process.env.SHOT}-draft-${width}.png`, animations: 'disabled' });
  }
  await other.getByRole('button', { name: 'Delete draft' }).click();
  await expect(other.getByRole('textbox', { name: 'Your message' })).toHaveValue('');
  await expect.poll(() => JSON.stringify(rows.get('research')?.content)).not.toContain('Hello Dr. Ray.');
  await other.context().close();
});

test('drafts written signed out are offered at sign-in', async ({ page }) => {
  const rows = new Map<string, Row>([['research', researchRow()]]);
  await signedIn(page, rows);
  await quietSearch(page);
  await page.addInitScript(() => {
    if (!window.sessionStorage.getItem('once')) window.localStorage.setItem('scholarly.preferences.v1', JSON.stringify({ drafts: { A1: { name: 'Dr. Ada Ray', text: 'Written signed out.', at: '2026-01-02T00:00:00.000Z' } } }));
    window.sessionStorage.setItem('once', '1');
  });
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Are these email drafts yours?' })).toBeVisible();
  if (process.env.SHOT) for (const [width, height] of [[1280, 800], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `${process.env.SHOT}-claim-${width}.png`, animations: 'disabled' });
  }
  await page.getByRole('button', { name: 'Yes, they’re mine' }).click();
  await expect.poll(() => JSON.stringify(rows.get('research')?.content)).toContain('Written signed out.');
});

test('writing a draft on a device that is behind keeps the newer areas from the account', async ({ page }) => {
  const rows = new Map<string, Row>([['research', researchRow()]]);
  await signedIn(page, rows);
  await openDraft(page);
  const box = page.getByRole('textbox', { name: 'Your message' });
  await expect(box).toBeVisible();
  // Another device changes the note.
  rows.set('research', { updated_at: '2026-02-01T00:00:00.000Z', content: { ...researchRow().content, note: 'newer note' } });
  await box.fill('A draft.');
  await expect.poll(() => JSON.stringify(rows.get('research')?.content)).toContain('A draft.');
  expect(rows.get('research')?.content.note).toBe('newer note');
});

test('the composer saves after a pause in typing and says so only once the account has it', async ({ page }) => {
  const rows = new Map<string, Row>([['research', researchRow()]]);
  await signedIn(page, rows);
  await openDraft(page);
  const box = page.getByRole('textbox', { name: 'Your message' });
  const dialog = page.getByRole('dialog');
  await box.pressSequentially('Hello', { delay: 100 });
  await expect(dialog.getByText('Saving…', { exact: true })).toBeVisible();
  await page.waitForTimeout(2000); // still inside the pause
  expect(JSON.stringify(rows.get('research')?.content)).not.toContain('Hello');
  await expect(dialog.getByText('Saved', { exact: true }).first()).toBeVisible();
  expect(JSON.stringify(rows.get('research')?.content)).toContain('Hello');
  if (process.env.SHOT) for (const [width, height] of [[1280, 800], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `${process.env.SHOT}-saved-${width}.png` });
  }

  // Closing does not wait for the pause.
  await box.fill('Hello again');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect.poll(() => JSON.stringify(rows.get('research')?.content), { timeout: 2000 }).toContain('Hello again');
});

test('a draft that cannot be saved says so and is saved when the account is back', async ({ page }) => {
  test.setTimeout(60_000); // the Supabase client retries a dead connection for a few seconds first
  const rows = new Map<string, Row>([['research', researchRow()]]);
  await signedIn(page, rows);
  await openDraft(page);
  let down = true;
  await page.route((url) => url.pathname === '/rest/v1/student_saves', (route) =>
    !down || route.request().method() === 'OPTIONS' ? route.fallback() : route.abort());
  await page.getByRole('textbox', { name: 'Your message' }).fill('Offline words.');
  await expect(page.getByText('Couldn’t save to your account.', { exact: false }).first()).toBeVisible({ timeout: 20_000 });
  if (process.env.SHOT) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${process.env.SHOT}-failed-390.png` });
  }
  down = false;
  await expect.poll(() => JSON.stringify(rows.get('research')?.content), { timeout: 15_000 }).toContain('Offline words.');
  await expect(page.getByRole('dialog').getByText('Saved', { exact: true }).first()).toBeVisible();
});

test('Open in Gmail carries the address, subject and message, and only the address is not saved', async ({ page }) => {
  const rows = new Map<string, Row>([['research', researchRow()]]);
  await signedIn(page, rows);
  await page.context().route('https://mail.google.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'gmail' }));
  await openDraft(page);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Your message' }).fill('');
  await expect(dialog.getByRole('button', { name: 'Open in Gmail' })).toBeDisabled();
  await dialog.getByRole('textbox', { name: 'To' }).fill('ray@example.edu');
  await dialog.getByRole('textbox', { name: 'Subject' }).fill('Your optics paper');
  await dialog.getByRole('textbox', { name: 'Your message' }).fill('Hello Dr. Ray.');
  if (process.env.SHOT) for (const [width, height] of [[1280, 800], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `${process.env.SHOT}-gmail-${width}.png`, animations: 'disabled' });
  }
  const opened = page.context().waitForEvent('page');
  await dialog.getByRole('link', { name: 'Open in Gmail' }).click();
  const url = new URL((await opened).url());
  expect([url.searchParams.get('to'), url.searchParams.get('su'), url.searchParams.get('body')]).toEqual(['ray@example.edu', 'Your optics paper', 'Hello Dr. Ray.']);
  await expect.poll(() => JSON.stringify(rows.get('research')?.content)).toContain('Your optics paper');
  expect(JSON.stringify(rows.get('research')?.content)).not.toContain('ray@example.edu');

  await dialog.getByRole('textbox', { name: 'Your message' }).fill('é'.repeat(3000));
  await expect(dialog.getByText('too long to open in Gmail', { exact: false })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Open in Gmail' })).toBeDisabled();
});

// Needs the app started with sending switched on: NEXT_PUBLIC_GMAIL_SEND=1 and any NEXT_PUBLIC_GOOGLE_CLIENT_ID.
test('Send asks first, sends through Gmail once, and says when it was refused', async ({ page }) => {
  test.skip(process.env.NEXT_PUBLIC_GMAIL_SEND !== '1', 'sending is switched off');
  const sent: string[] = [];
  let status = 200;
  // Google's script and Gmail are both stand-ins: nothing leaves the test.
  await page.route('https://accounts.google.com/gsi/client', (route) => route.fulfill({ contentType: 'text/javascript',
    body: "window.google={accounts:{oauth2:{initTokenClient:(o)=>({requestAccessToken:()=>o.callback({access_token:'t',scope:o.scope})})}}};" }));
  await page.route('https://gmail.googleapis.com/**', (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    sent.push(Buffer.from(route.request().postDataJSON().raw, 'base64url').toString('utf8'));
    return route.fulfill({ status, headers: cors, json: {} });
  });
  await signedIn(page, new Map<string, Row>([['research', researchRow()]]));
  await openDraft(page);
  const dialog = page.getByRole('dialog');
  const send = dialog.getByRole('button', { name: 'Send', exact: true });
  await expect(send).toBeDisabled();
  await dialog.getByRole('textbox', { name: 'To' }).fill('ray@example.edu');
  await dialog.getByRole('textbox', { name: 'Subject' }).fill('Your optics paper');
  await dialog.getByRole('textbox', { name: 'Your message' }).fill('Hello Dr. Ray.');
  await send.click();
  await expect(dialog.getByText('Send this email to ray@example.edu?', { exact: false })).toBeVisible();
  expect(sent).toHaveLength(0);
  if (process.env.SHOT) for (const [width, height] of [[1280, 800], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await dialog.getByRole('button', { name: 'Yes, send' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${process.env.SHOT}-send-${width}.png`, animations: 'disabled' });
  }
  await dialog.getByRole('button', { name: 'Yes, send' }).click();
  await expect(dialog.getByText('Sent.', { exact: true })).toBeVisible();
  await expect(send).toBeDisabled();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain('To: ray@example.edu');

  status = 403;
  await dialog.getByRole('textbox', { name: 'Subject' }).fill('Again');
  await send.click();
  await dialog.getByRole('button', { name: 'Yes, send' }).click();
  await expect(dialog.getByText('Nothing was sent.', { exact: false })).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Your message' })).toHaveValue('Hello Dr. Ray.');
});

test('signed out, the composer says the draft is on this device only', async ({ page }) => {
  await page.route((url) => url.pathname.startsWith('/auth/v1/'), (route) => route.fulfill({ headers: cors, json: {} }));
  await page.addInitScript((value) => window.localStorage.setItem('scholarly.preferences.v1', value),
    JSON.stringify({ ...researchRow().content, location: newYork }));
  await openDraft(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('With an account, we fill in a public address', { exact: false })).toBeVisible();
  await page.getByRole('textbox', { name: 'Your message' }).fill('Just here.');
  await expect(dialog.getByText('Saved on this device only').first()).toBeVisible();
  // Copying and sending ask for an account first, and the text stays theirs to read
  for (const name of ['Copy draft', 'Open in Gmail']) {
    await dialog.getByRole('button', { name }).click();
    await expect(dialog.getByText('Sign up to send your email')).toBeVisible();
    if (process.env.SHOT && name === 'Copy draft') for (const [width, height] of [[1440, 900], [820, 1180], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.screenshot({ path: `${process.env.SHOT}-signup-${width}.png`, animations: 'disabled' });
    }
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
  }
  await dialog.getByRole('link', { name: 'Open in Gmail' }).waitFor({ state: 'detached' });
  await dialog.getByRole('button', { name: 'Copy draft' }).click();
  await dialog.getByRole('link', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/login\?mode=signup/);
  expect(await page.evaluate(() => window.localStorage.getItem('scholarly.preferences.v1'))).toContain('Just here.');
});

test('a new draft starts empty, fills a public address, and checks before leaving for Gmail', async ({ page }) => {
  const rows = new Map<string, Row>([['research', researchRow()]]);
  await signedIn(page, rows);
  await page.context().route('https://mail.google.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'gmail' }));
  await page.route((url) => url.pathname === '/api/profile/share', (route) => route.fulfill({ json: { token: 'abc', name: { handle: 'SamR1234', changeableAt: '2027-01-01T00:00:00.000Z' } } }));
  const paper = (id: string, title: string, year: number) => ({ id, title, year, venue: null, citedBy: 0 });
  await openDraft(page, { email: 'ray@example.edu', source: 'paper', year: 2025 }, [paper('W1', 'Bending light in thin films', 2025), paper('W2', 'Slow light in cold gases', 2024)]);
  const dialog = page.getByRole('dialog');
  const message = dialog.getByRole('textbox', { name: 'Your message' });
  await expect(dialog.getByRole('textbox', { name: 'To' })).toHaveValue('ray@example.edu');
  await expect(dialog.getByText('Public address from their paper (2025).', { exact: false })).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Subject' })).toHaveValue('High school student: a question about your work on Optics');
  // Nothing is written for them
  await expect(message).toHaveValue('');
  await expect(dialog.getByText('Show you read their work')).toBeVisible();
  // Opening the composer alone saves nothing
  expect(rows.get('research')?.content.drafts ?? {}).toEqual({});
  // Copying a sentence from the example brings a gentle warning, and rewording it clears it
  const nudge = dialog.getByText('Some of this matches the example.', { exact: false });
  await message.fill('I have spent two summers logging insects in our school garden.');
  await expect(nudge).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Copy draft' })).toBeEnabled();
  if (process.env.SHOT) for (const [width, height] of [[1440, 900], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `${process.env.SHOT}-nudge-${width}.png`, animations: 'disabled' });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await message.fill('I counted bees behind my house.');
  await expect(nudge).toBeHidden();
  // Tapping one of their papers puts only its title in
  await message.fill('I read ');
  await message.press('End');
  await dialog.getByRole('button', { name: 'Slow light in cold gases (2024)' }).click();
  await expect(message).toHaveValue('I read “Slow light in cold gases” (2024)');
  await message.fill('Dear Dr. Ray,\n\nMy name is [your name].\n\nThank you for your time,');

  // The profile link arrives as a visible sentence above the sign-off, which they can edit
  await dialog.getByRole('button', { name: 'Attach my profile paper' }).click();
  await dialog.getByRole('button', { name: /Add a link to it/ }).click();
  await expect(message).toHaveValue(/what I’ve worked on so far: http:\/\/localhost:3000\/@SamR1234\n\nThank you for your time,/);
  if (process.env.SHOT) for (const [width, height] of [[1440, 900], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `${process.env.SHOT}-composer-${width}.png`, animations: 'disabled' });
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  await dialog.getByRole('button', { name: 'Attach my profile paper' }).click();
  await dialog.getByRole('button', { name: /Save it as a PDF/ }).click();
  await dialog.getByRole('button', { name: 'Open in Gmail' }).click();
  await expect(dialog.getByText('1 blank is still in your email', { exact: false })).toBeVisible();
  await expect(dialog.getByText('Gmail won’t add it for you', { exact: false })).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-reminder.png`, animations: 'disabled' });
  const opened = page.context().waitForEvent('page');
  await dialog.getByRole('link', { name: 'Open Gmail' }).click();
  expect(new URL((await opened).url()).searchParams.get('body')).toContain('attached my Scholarly profile as a PDF');
  expect(JSON.stringify(rows.get('research')?.content)).not.toContain('ray@example.edu');
});

test('adding the link when sharing is off opens the share window, and Escape returns to the email', async ({ page }) => {
  const blank = readProfile(null);
  const paper = publish({ ...blank, field: 'Physics', name: 'Sam', goal: 'the sky', abstract: 'Light.' }, []);
  await signedIn(page, new Map<string, Row>([['research', researchRow()], ['paper', { updated_at: '2026-01-01T00:00:00.000Z', content: { profile: paper, figures: [] } }]]));
  await page.route((url) => url.pathname === '/api/profile/share', (route) => route.fulfill({ json: { token: null, name: null } }));
  await openDraft(page);
  await page.getByRole('button', { name: 'Attach my profile paper' }).click();
  await page.getByRole('button', { name: /Add a link to it/ }).click();
  const share = page.getByRole('dialog', { name: 'Share your paper' });
  await expect(share.getByRole('button', { name: 'Create link' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(share).toBeHidden();
  await expect(page.getByRole('textbox', { name: 'Your message' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Your message' })).not.toHaveValue(/Scholarly profile/);
});

test('typing while the share link loads is kept', async ({ page }) => {
  await signedIn(page, new Map<string, Row>([['research', researchRow()]]));
  let answer = () => {};
  const held = new Promise<void>((resolve) => { answer = resolve; });
  await page.route((url) => url.pathname === '/api/profile/share', async (route) => { await held; await route.fulfill({ json: { token: 'abc', name: null } }); });
  await openDraft(page);
  const dialog = page.getByRole('dialog');
  const message = dialog.getByRole('textbox', { name: 'Your message' });
  await dialog.getByRole('button', { name: 'Attach my profile paper' }).click();
  await dialog.getByRole('button', { name: /Add a link to it/ }).click();
  await message.fill('Typed while waiting.');
  answer();
  await expect(message).toHaveValue(/^Typed while waiting\.\n\n.*\/p\/abc$/);
});

test('a paper title goes at the end of a saved draft that has not been clicked into', async ({ page }) => {
  const row = researchRow();
  (row.content as Record<string, unknown>).drafts = { A1: { name: 'Dr. Ada Ray', text: 'Dear Dr. Ray,\n\nI read', at: '2026-12-01T00:00:00.000Z' } };
  await signedIn(page, new Map<string, Row>([['research', row]]));
  await openDraft(page, null, [{ id: 'W1', title: 'Slow light', year: 2024, venue: null, citedBy: 0 }]);
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('textbox', { name: 'Your message' })).toHaveValue(/I read/);
  await dialog.getByRole('button', { name: 'Slow light (2024)' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Your message' })).toHaveValue('Dear Dr. Ray,\n\nI read “Slow light” (2024)');
});

// ---- the email tracker ----
const shots = async (page: Page, name: string) => {
  if (!process.env.SHOT) return;
  for (const [width, height] of [[1440, 900], [820, 1180], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: `${process.env.SHOT}-${name}-${width}.png`, animations: 'disabled' });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
};

test('copying a draft asks if it was sent, and a yes puts the researcher on the list', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const rows = new Map<string, Row>([['research', researchRow()]]);
  await signedIn(page, rows);
  await openDraft(page, { email: 'ray@mit.edu', source: 'paper', year: 2025 });
  await page.getByRole('textbox', { name: 'Your message' }).fill('Good afternoon Dr. Ray, I read your paper.');
  await page.getByRole('button', { name: 'Copy draft' }).click();
  await expect(page.getByText('Did you send it to Dr. Ada Ray?')).toBeVisible();
  await shots(page, 'question');
  await page.getByRole('button', { name: 'Not yet' }).click();
  expect(JSON.stringify(rows.get('research')?.content.emails ?? {})).toBe('{}');
  await page.getByRole('button', { name: 'Copy draft' }).click();
  await page.getByRole('button', { name: 'Yes, add to my list' }).click();
  await expect.poll(() => JSON.stringify(rows.get('research')?.content.emails)).toContain('"university":"MIT"');
  expect(JSON.stringify(rows.get('research')?.content.emails)).not.toContain('ray@mit.edu');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText(/You emailed them/)).toBeVisible();
  await shots(page, 'profile');
  await page.getByRole('button', { name: 'See your emails' }).click();
  await expect(page.getByRole('dialog', { name: 'Your emails' })).toContainText('today');
});

test('the Dashboard counts a due follow-up, which starts empty and is offered once', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const entry = (name: string, days: number, status = 'waiting') => ({ name, university: 'MIT', sentAt: ago(days), at: ago(days), status, subject: 'A question', text: `Dear ${name}, hello.` });
  const row = researchRow();
  row.content.emails = { A1: entry('Dr. Ada Ray', 19), A2: entry('Dr. Luis Ortega', 4), A3: entry('Dr. Mei Tanaka', 28, 'yes') };
  const rows = new Map<string, Row>([['research', row]]);
  await signedIn(page, rows);
  await quietSearch(page);
  await page.route((url) => url.pathname === '/api/researchers/A1/email', (route) => route.fulfill({ json: { found: null } }));
  await page.goto('/dashboard');
  const button = page.getByRole('button', { name: /Your emails/ });
  await expect(button).toContainText('1 to follow up');
  await shots(page, 'dashboard');
  await button.click();
  await shots(page, 'list');

  await page.getByRole('button', { name: 'Remove Dr. Luis Ortega from your emails' }).click();
  await expect(page.getByText('Removed Dr. Luis Ortega.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Dr. Luis Ortega', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Write a follow-up' }).click();
  const box = page.getByRole('textbox', { name: 'Your follow-up' });
  await expect(box).toHaveValue('');
  await box.fill('I recently reached out about your work.');
  await shots(page, 'followup');
  await page.getByRole('button', { name: 'Your first email' }).click();
  await expect(page.getByText('Dear Dr. Ada Ray, hello.')).toBeVisible();
  await page.getByRole('button', { name: 'Copy follow-up' }).click();
  await page.getByRole('button', { name: 'Yes, I sent it' }).click();
  await expect(page.getByRole('button', { name: 'Write a follow-up' })).toBeHidden();
  await expect.poll(() => JSON.stringify(rows.get('research')?.content.emails)).toContain('followedUpAt');

  await page.getByRole('combobox', { name: 'Where it stands with Dr. Ada Ray' }).selectOption('replied');
  await expect.poll(() => JSON.stringify(rows.get('research')?.content.emails)).toContain('"status":"replied"');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(button).not.toContainText('to follow up');
});

test('follow-up reminder emails are off until the student ticks the box', async ({ page }) => {
  const sentAt = new Date(Date.now() - 19 * 86_400_000).toISOString();
  const row = researchRow();
  row.content.emails = { A1: { name: 'Dr. Ada Ray', university: 'MIT', sentAt, at: sentAt, status: 'waiting', subject: 'A question', text: 'Hello.' } };
  await signedIn(page, new Map([['research', row]]));
  await quietSearch(page);
  let on: boolean | null = null; // no row until they first tick it; the row stays after that
  await page.route((url) => url.pathname === '/rest/v1/email_reminders', (route) => {
    const method = route.request().method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (method === 'GET') return route.fulfill({ headers: cors, json: on === null ? [] : [{ is_on: on }] });
    if (method === 'POST' && on !== null) return route.fulfill({ status: 409, headers: cors, json: { code: '23505', message: 'duplicate' } });
    on = method === 'POST' ? true : route.request().postDataJSON().is_on;
    return route.fulfill({ status: method === 'POST' ? 201 : 204, headers: cors });
  });
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /Your emails/ }).click();
  const box = page.getByRole('checkbox', { name: 'Email me when a follow-up is due' });
  await expect(box).not.toBeChecked();
  await box.click();
  await expect(box).toBeChecked();
  expect(on).toBe(true);
  await shots(page, 'reminders');
  await box.click();
  await expect(box).not.toBeChecked();
  expect(on).toBe(false);
  await box.click(); // on again, over the row that was kept
  await expect(box).toBeChecked();
  expect(on).toBe(true);
});

test('the stop link asks first, then turns reminders off', async ({ page }) => {
  let posted = 0;
  await page.route((url) => url.pathname === '/api/reminders/stop', (route) => { posted += 1; return route.fulfill({ json: { ok: true } }); });
  await page.goto('/reminders/stop?token=0f8fad5b-d9cb-469f-a165-70867728950e');
  await expect(page.getByRole('heading', { name: 'Stop reminder emails?' })).toBeVisible();
  expect(posted).toBe(0);
  await shots(page, 'stop');
  await page.getByRole('button', { name: 'Stop reminders' }).click();
  await expect(page.getByRole('heading', { name: 'Reminders are off' })).toBeVisible();
  expect(posted).toBe(1);
});

test('a stop link that matches nothing says so, and how to stop', async ({ page }) => {
  await page.route((url) => url.pathname === '/api/reminders/stop', (route) => route.fulfill({ status: 404, json: { error: 'no' } }));
  await page.goto('/reminders/stop?token=0f8fad5b-d9cb-469f-a165-70867728950e');
  await page.getByRole('button', { name: 'Stop reminders' }).click();
  await expect(page.getByRole('heading', { name: 'This link didn’t work' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'help@bescholarly.org' })).toBeVisible();
  await shots(page, 'stop-unknown');
  await page.goto('/reminders/stop'); // a link cut short
  await expect(page.getByRole('heading', { name: 'This link didn’t work' })).toBeVisible();
});

test('after the first email they say they sent, reminders are offered once', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await signedIn(page, new Map([['research', researchRow()]]));
  let on = false;
  await page.route((url) => url.pathname === '/rest/v1/email_reminders', (route) => {
    const method = route.request().method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (method === 'GET') return route.fulfill({ headers: cors, json: on ? [{ is_on: true }] : [] });
    on = method === 'POST';
    return route.fulfill({ status: 201, headers: cors });
  });
  await openDraft(page);
  await page.getByRole('textbox', { name: 'Your message' }).fill('Good afternoon Dr. Ray.');
  await page.getByRole('button', { name: 'Copy draft' }).click();
  await page.getByRole('button', { name: 'Yes, add to my list' }).click();
  await expect(page.getByText('Want an email when it’s time to follow up?')).toBeVisible();
  expect(on).toBe(false);
  await shots(page, 'offer');
  await page.getByRole('button', { name: 'Yes, remind me' }).click();
  await expect(page.getByText('Want an email when it’s time to follow up?')).toBeHidden();
  expect(on).toBe(true);
});

test('the reminder email’s button opens that follow-up', async ({ page }) => {
  const sentAt = new Date(Date.now() - 19 * 86_400_000).toISOString();
  const row = researchRow();
  row.content.emails = { A1: { name: 'Dr. Ada Ray', university: 'MIT', sentAt, at: sentAt, status: 'waiting', subject: 'A question', text: 'Hello.' } };
  await signedIn(page, new Map([['research', row]]));
  await quietSearch(page);
  await page.route((url) => url.pathname === '/api/researchers/A1/email', (route) => route.fulfill({ json: { found: null } }));
  await page.goto('/dashboard?followup=A1');
  await expect(page.getByRole('heading', { name: 'Follow up with Dr. Ada Ray' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('the reminder email’s button asks a signed-out student to log in', async ({ page }) => {
  await page.goto('/dashboard?followup=A1');
  await expect(page).toHaveURL(/\/login\?mode=login$/);
});
