// The age question and "Delete account" in the real pages. Supabase and the delete route are faked.
import { test, expect, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

// Signs the browser in as an account that has, or hasn't, passed the check. Returns what was asked of the server.
async function signedIn(page: Page, confirmed: boolean, lastSignIn = '2026-01-01T00:00:00Z') {
  const seen = { deleted: 0, saved: [] as unknown[] };
  const user = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'student@example.com', created_at: '2026-01-01T00:00:00Z', last_sign_in_at: lastSignIn, user_metadata: confirmed ? { age_ok: true, terms_ok: '2026-12-28T00:00:00.000Z' } : {} };
  const session = { access_token: `${part({ alg: 'HS256' })}.${part({ sub: 'u1', exp: 4102444800 })}.sig`, refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user };
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0];
  await page.addInitScript((cookie) => {
    if (!window.sessionStorage.getItem('seeded')) document.cookie = cookie; // once, so signing out stays signed out
    window.sessionStorage.setItem('seeded', '1');
  }, `sb-${ref}-auth-token=base64-${part(session)}; path=/`);
  await page.route((url) => url.pathname.startsWith('/auth/v1/'), (route) => {
    const request = route.request();
    if (request.method() === 'PUT') { seen.saved.push(request.postDataJSON().data); user.user_metadata = { age_ok: true, terms_ok: '2026-12-28T00:00:00.000Z' }; }
    if (request.url().includes('/token')) return route.fulfill({ headers: cors, json: session });
    return route.fulfill({ headers: cors, json: user });
  });
  await page.route((url) => url.pathname.startsWith('/rest/v1/'), (route) => route.fulfill({ status: route.request().method() === 'GET' ? 200 : 204, headers: cors, json: [] }));
  await page.route((url) => url.pathname === '/api/account', (route) => { seen.deleted += 1; return route.fulfill({ json: { ok: true } }); });
  return seen;
}

async function answer(page: Page, year: string) {
  await page.getByLabel('Birth month').selectOption('3');
  await page.getByLabel('Birth year').selectOption(year);
  await page.getByRole('checkbox', { name: /I agree/ }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText(`You entered March ${year}. Is that right?`)).toBeVisible();
  await page.getByRole('button', { name: 'Yes, continue' }).click();
}

test('an account that hasn’t answered is asked, and only the yes is saved', async ({ page }) => {
  const seen = await signedIn(page, false);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\/age/);
  await answer(page, '2008');
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(seen.saved).toEqual([{ age_ok: true, terms_ok: expect.any(String) }]);
  expect(seen.deleted).toBe(0);
});

test('under 13 deletes the account and blocks a second try', async ({ page }) => {
  const seen = await signedIn(page, false);
  await page.goto('/login/age');
  await answer(page, String(new Date().getFullYear() - 8));
  await expect(page.getByRole('status')).toHaveText('Sorry, you can’t have a Scholarly account.');
  expect(seen.deleted).toBe(1);
  await page.goto('/login');
  await expect(page.getByText('Sorry, you can’t have a Scholarly account.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0);
});

test('a slow device clock can’t get an older account deleted', async ({ page }) => {
  const seen = await signedIn(page, false, '2026-06-01T00:00:00Z'); // signed in months after it was made
  // A block stamped by a clock that is years behind, so the account looks newer than the block.
  await page.context().addCookies([{ name: 'scholarly-age', value: '1000.', url: 'http://localhost:3000' }]);
  await page.goto('/login/age');
  await expect(page.getByRole('status')).toHaveText('Sorry, you can’t have a Scholarly account.');
  expect(seen.deleted).toBe(0);
});

test('a brand-new account made after the block is deleted', async ({ page }) => {
  const seen = await signedIn(page, false, '2026-01-01T00:05:00Z');
  await page.context().addCookies([{ name: 'scholarly-age', value: '1000.', url: 'http://localhost:3000' }]);
  await page.goto('/login/age');
  await expect(page.getByRole('status')).toHaveText('Sorry, you can’t have a Scholarly account.');
  expect(seen.deleted).toBe(1);
});

test('signing up under 13 sends nothing', async ({ page }) => {
  let signups = 0;
  await page.route('**/auth/v1/**', (route) => {
    if (route.request().url().includes('/signup')) signups += 1;
    return route.fulfill({ headers: cors, json: { external: { google: true } } });
  });
  await page.goto('/login');
  await page.getByLabel('Email').fill('kid@example.com');
  await page.getByLabel('Password').fill('a-long-password');
  await page.getByLabel('Birth month').selectOption('3');
  await page.getByLabel('Birth year').selectOption(String(new Date().getFullYear() - 8));
  await page.getByRole('checkbox', { name: /I agree/ }).check();
  await page.locator('form').getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByRole('status')).toHaveText('Sorry, you can’t have a Scholarly account.');
  await page.reload();
  await expect(page.getByText('Sorry, you can’t have a Scholarly account.')).toBeVisible();
  expect(signups).toBe(0);
});

test('Delete account needs "delete" typed, then removes it and goes home', async ({ page }) => {
  const seen = await signedIn(page, true);
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem('kept')) return;
    window.sessionStorage.setItem('kept', '1');
    window.localStorage.setItem('scholarly.preferences.v1:u1', JSON.stringify({ interests: [{ id: 'physics/optics', label: 'Optics', field: 'Physics', subfield: 'Optics' }] }));
  });
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Delete account' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete your account?' });
  const confirm = dialog.getByRole('button', { name: 'Delete account' });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').fill('delete');
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-delete-${page.viewportSize()!.width}.png`, animations: 'disabled' });
  await confirm.click();
  await expect(page).toHaveURL(/localhost:3000\/$/);
  expect(seen.deleted).toBe(1);
  expect(await page.evaluate(() => window.localStorage.getItem('scholarly.preferences.v1:u1'))).toBeNull();
});

test('an older sign-in has to be repeated before the account is deleted', async ({ page }) => {
  await signedIn(page, true);
  await page.route((url) => url.pathname === '/api/account', (route) => route.fulfill({ status: 403, json: { reauth: true } }));
  await page.addInitScript(() => window.localStorage.setItem('scholarly.preferences.v1:u1', JSON.stringify({ interests: [{ id: 'physics/optics', label: 'Optics', field: 'Physics', subfield: 'Optics' }] })));
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Delete account' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete your account?' });
  await dialog.getByRole('textbox').fill('delete');
  await dialog.getByRole('button', { name: 'Delete account' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('For your safety, sign in again to delete your account.');
  await dialog.getByRole('button', { name: 'Sign in again' }).click();
  await expect(page).toHaveURL(/\/login\?mode=login&next=\/profile/);
});
