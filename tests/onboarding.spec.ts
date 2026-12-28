// First-login onboarding: opens by itself once per account, and ends by inviting the student to start a profile.
// Supabase is faked in the browser.
import { test, expect, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const DIALOG = 'What fields excite you?';
const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const user = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'student@example.com', user_metadata: { age_ok: true, terms_ok: '2026-12-28T00:00:00.000Z' } };
const session = { access_token: `${part({ alg: 'HS256' })}.${part({ sub: 'u1', exp: 4102444800 })}.sig`, refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user };

// Signs the browser in and fakes the account's "already asked" flag. Returns the saves made to it.
async function signedIn(page: Page, { asked = false, profilePage = true } = {}) {
  const account = { asked, saves: [] as unknown[] };
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0];
  await page.addInitScript((cookie) => { document.cookie = cookie; }, `sb-${ref}-auth-token=base64-${part(session)}; path=/`);
  await page.route((url) => url.pathname.startsWith('/auth/v1/'), (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: user }));
  await page.route((url) => url.pathname === '/rest/v1/profiles', (route) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const method = route.request().method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (method === 'PATCH') { account.asked = true; account.saves.push(route.request().postDataJSON()); return route.fulfill({ status: 204, headers: cors }); }
    return route.fulfill({ headers: cors, json: [{ has_completed_onboarding: account.asked }] });
  });
  // Nothing saved on the account yet; saves are accepted.
  await page.route((url) => url.pathname === '/rest/v1/student_saves', (route) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const method = route.request().method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    return route.fulfill({ headers: cors, json: method === 'GET' ? [] : [{ updated_at: '2026-01-01T00:00:00.000Z' }] });
  });
  await page.route((url) => url.pathname === '/profile', (route) => route.fulfill({ status: profilePage ? 200 : 404, contentType: 'text/html', body: 'profile' }));
  return account;
}

const device = (page: Page, saved: object) => page.addInitScript((value) => {
  if (!window.localStorage.getItem('scholarly.preferences.v1')) window.localStorage.setItem('scholarly.preferences.v1', value);
}, JSON.stringify(saved));

async function finishAreas(page: Page) {
  await page.getByRole('button', { name: 'Physics', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('dialog').locator('section button').first().click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'No thanks' }).click();
}

test('a first login opens onboarding, even if it was skipped on this device while signed out', async ({ page }) => {
  const account = await signedIn(page);
  await device(page, { onboarded: true, interests: [] });
  await page.goto('/dashboard');
  await finishAreas(page);
  await expect(page.getByRole('heading', { name: 'Start your profile' })).toBeVisible();
  expect(account.saves).toEqual([{ has_completed_onboarding: true }]);
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
  const checked = page.waitForResponse((response) => response.url().includes('/rest/v1/profiles') && response.request().method() === 'GET');
  await page.reload();
  await checked;
  await expect(page.getByText('Researching:')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
});

test('the invite opens the profile page', async ({ page }) => {
  await signedIn(page);
  await page.goto('/dashboard');
  await finishAreas(page);
  await page.getByRole('link', { name: 'Start my profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
});

test('no invite while there is no profile page', async ({ page }) => {
  await signedIn(page, { profilePage: false });
  await page.goto('/dashboard');
  await finishAreas(page);
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
});

test('an area is required: no skip and Escape does not close it, but Home stays reachable', async ({ page }) => {
  await signedIn(page, { asked: true }); // skipped before: asked again
  await page.goto('/researchers');
  await expect(page.getByRole('heading', { name: DIALOG })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Skip' })).toBeHidden();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: DIALOG })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Menu' }).hover();
  await page.getByRole('dialog').getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('a typed interest counts as a pick', async ({ page }) => {
  await signedIn(page);
  await page.goto('/papers');
  await page.getByLabel('Add your own interest').fill('dark matter');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'No thanks' }).click();
  await expect(page.getByRole('heading', { name: 'Start your profile' })).toBeVisible();
});

test('an account with areas saved is not asked on a new device', async ({ page }) => {
  await signedIn(page, { asked: true });
  await page.route((url) => url.pathname === '/rest/v1/student_saves', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
    json: [{ updated_at: '2026-01-01T00:00:00.000Z', content: { onboarded: true, interests: [{ id: 'physics/optics', field: 'Physics', subfield: 'Optics', label: 'Optics' }], activeId: 'physics/optics', note: '' } }],
  }));
  await page.goto('/dashboard');
  await expect(page.getByText('Optics').first()).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
});

test('areas picked while signed out are not asked for again', async ({ page }) => {
  const account = await signedIn(page);
  await device(page, { onboarded: true, interests: [{ id: 'physics/optics', field: 'Physics', subfield: 'Optics', label: 'Optics' }] });
  await page.goto('/dashboard');
  await expect.poll(() => account.saves.length).toBe(1);
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
});

test.describe('signed out', () => {
  test.beforeEach(async ({ page }) => {
    await page.route((url) => url.pathname.startsWith('/auth/v1/'), (route) => route.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: {} }));
  });

  test('the welcome offers both ways in, and "Get started" goes to the fields without an account', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Step into research' })).toBeVisible();
    await expect(page.getByText('Jump right in. No account needed.')).toBeVisible();
    await page.getByRole('button', { name: 'Get started' }).click();
    await expect(page.getByRole('heading', { name: DIALOG })).toBeVisible();
    await finishAreas(page);
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
  });

  test('"Log in" shows sign-in, and the fields offer no second way to log in', async ({ page }) => {
    await page.goto('/papers');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Join a web of scholars' })).toBeVisible();
    await page.getByRole('button', { name: 'I’m new here' }).click();
    await page.getByRole('button', { name: 'Physics', exact: true }).click();
    await expect(page.getByRole('button', { name: 'I have an account' })).toHaveCount(0);
  });

  test('the last step offers a ZIP or city, and a picked place is kept', async ({ page }) => {
    await page.route((url) => url.pathname === '/api/places', (route) => route.fulfill({ json: { results: [{ id: 'p1', label: 'Boston, MA' }] } }));
    await page.route((url) => url.pathname === '/api/recommendations', (route) => route.fulfill({ json: { location: { geohash: 'drt2z', label: 'Boston, MA' }, recommendations: [] } }));
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Get started' }).click();
    await page.getByRole('button', { name: 'Physics', exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('dialog').locator('section button').first().click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Anything specific you’re interested in?' })).toBeVisible();
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.getByRole('heading', { name: 'Allow location for recommendations?' })).toBeVisible();
    await page.getByRole('dialog').getByLabel('ZIP or city').fill('Boston');
    await page.getByRole('dialog').getByRole('button', { name: 'Find' }).click();
    await page.getByRole('button', { name: 'Boston, MA' }).click();
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
    await expect(page.getByText('Near: Boston, MA')).toBeVisible();
  });

  async function toLocationStep(page: Page) {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Get started' }).click();
    await page.getByRole('button', { name: 'Physics', exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('dialog').locator('section button').first().click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }

  test('"No thanks" holds even if the browser shares the location afterwards', async ({ page }) => {
    // The location prompt stays open until the test answers it.
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (ok) => {
        Object.assign(window, { allow: () => ok({ coords: { latitude: 42.36, longitude: -71.06 } } as GeolocationPosition) });
      };
    });
    const sent: string[] = [];
    await page.route((url) => url.pathname === '/api/recommendations', (route) => { sent.push(route.request().postData() ?? ''); return route.fulfill({ json: { recommendations: [] } }); });
    await toLocationStep(page);
    await page.getByRole('dialog').getByRole('button', { name: 'Use my location' }).click();
    await page.getByRole('button', { name: 'No thanks' }).click();
    await page.evaluate(() => (window as unknown as { allow: () => void }).allow());
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
    expect(sent).toEqual([]);
  });

  // Onboarding can start on any of these pages; the sky holds until that page's content is in.
  for (const [path, api, body] of [
    ['/papers', '/api/papers/recommended', { results: [] }],
    ['/researchers', '/api/recommendations', { recommendations: [] }],
  ] as const) {
    test(`started on ${path}, the mist waits for the page to load`, async ({ page }) => {
      await device(page, { interests: [], location: { geohash: 'drt2z', label: 'Boston, MA' } });
      let answer = () => {};
      const held = new Promise<void>((resolve) => { answer = resolve; });
      await page.route((url) => url.pathname === api, async (route) => { await held; await route.fulfill({ json: body }); });
      await page.goto(path);
      await page.getByRole('button', { name: 'Get started' }).click();
      await page.getByRole('button', { name: 'Physics', exact: true }).click();
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await page.getByRole('dialog').locator('section button').first().click();
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await page.getByRole('button', { name: 'Done' }).click(); // a saved place skips the location step
      await page.waitForTimeout(3000); // well past the settle time, well short of the 8s limit
      expect(await page.locator('html[data-landing]').count()).toBe(0); // checked once: a retrying check would outwait the clearing
      answer();
      await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
    });
  }

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('the page lands in the same time as the still mist clears', async ({ page }) => {
      await toLocationStep(page);
      await page.getByRole('button', { name: 'No thanks' }).click();
      await expect(page.locator('html[data-landing="still"]')).toHaveCount(1, { timeout: 12_000 });
      await expect(page.locator('main')).toHaveCSS('animation-duration', '1.4s');
    });
  });
});
