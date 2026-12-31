// Login screen: modes, plain-language errors, password reset and Google's honest state. Supabase is faked at the network.
import { test, expect, type Page } from '@playwright/test';
import { authMessage } from '../src/features/auth/errors';
import { cameFromRecentEmailLink } from '../src/features/auth/recovery';

test.use({ storageState: { cookies: [], origins: [] } });

async function fakeAuth(page: Page, { google = false } = {}) {
  const calls: string[] = [];
  await page.route('**/auth/v1/**', async (route) => {
    const url = new URL(route.request().url());
    calls.push(url.pathname + url.search);
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.endsWith('/settings')) return route.fulfill({ headers: cors, json: { external: { google } } });
    if (url.pathname.endsWith('/token')) return route.fulfill({ status: 400, headers: cors, json: { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' } });
    return route.fulfill({ headers: cors, json: {} });
  });
  return calls;
}

test('opens on Sign up, switches to Log in, and explains a wrong password', async ({ page }) => {
  await fakeAuth(page);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Join a web of scholars' })).toBeVisible();
  const toggle = page.getByRole('group', { name: 'Sign up or log in' });
  await expect(toggle.getByRole('button', { name: 'Sign up' })).toHaveAttribute('aria-pressed', 'true');
  await toggle.getByRole('button', { name: 'Log in' }).click();
  await page.getByLabel('Email').fill('student@example.com');
  await page.getByLabel('Password').fill('wrong-password');
  await page.locator('form').getByRole('button', { name: 'Log in' }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('That email and password don’t match.');
});

test('forgot password sends a reset link that comes back to the new-password screen', async ({ page }) => {
  const calls = await fakeAuth(page);
  await page.goto('/login?mode=login');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await page.getByLabel('Email').fill('student@example.com');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toContainText('a reset link is on its way');
  const recover = calls.find((call) => call.includes('/recover'));
  expect(decodeURIComponent(recover ?? '')).toContain('/auth/callback?next=/login/new-password');
});

test('Google button stays off until Google sign-in is set up', async ({ page }) => {
  await fakeAuth(page, { google: false });
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeDisabled();
  await expect(page.getByText('Google sign-in isn’t set up yet.')).toBeVisible();
});

test('the new-password screen needs a reset link', async ({ page }) => {
  await fakeAuth(page);
  await page.goto('/login/new-password');
  await expect(page).toHaveURL(/\/login\?error=reset/);
  await expect(page.locator('form').getByRole('alert')).toContainText('didn’t work');
});

// An emailed link opened in a browser that never asked for it (nothing stored, sign-in is after "#").
const jwt = `${Buffer.from('{"alg":"HS256"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: 'u1', exp: 4102444800 })).toString('base64url')}.sig`;

test('sign-up and reset emails do not depend on the browser that asked for them', async ({ page }) => {
  const calls = await fakeAuth(page);
  const bodies: string[] = [];
  page.on('request', (request) => { if (/\/(signup|recover)/.test(request.url())) bodies.push(request.postData() ?? ''); });
  await page.goto('/login');
  await page.getByLabel('Email').fill('student@example.com');
  await page.getByLabel('Password').fill('a-long-password');
  await page.getByLabel('Birth month').selectOption('3');
  await page.getByLabel('Birth year').selectOption('2008');
  // The box starts empty, and the account isn't made without it.
  const agree = page.getByRole('checkbox', { name: /I agree/ });
  await agree.uncheck();
  await page.locator('form').getByRole('button', { name: 'Sign up' }).click();
  expect(calls.some((call) => call.includes('/signup'))).toBe(false);
  await agree.check();
  await page.locator('form').getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByRole('status')).toContainText('finish signing up');
  const signup = calls.find((call) => call.includes('/signup')) ?? '';
  expect(decodeURIComponent(signup)).toContain(`redirect_to=${new URL(page.url()).origin}/auth/callback`);
  expect(JSON.parse(bodies[0]).code_challenge ?? null).toBeNull();
  // Only the yes and when they agreed are kept, never the birth date.
  expect(JSON.parse(bodies[0]).data).toEqual({ age_ok: true, terms_ok: expect.any(String) });
});

// Fakes Supabase for an opened email link. The dashboard and new-password pages check the sign-in on the server,
// which the fake can't satisfy, so the landing page is stood in for.
async function fakeLink(page: Page, landing: string) {
  const reached = { path: '' };
  await page.route('**/auth/v1/**', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
    json: { id: 'u1', aud: 'authenticated', email: 'student@example.com' },
  }));
  await page.route((url) => url.pathname === landing, (route) => { reached.path = landing; return route.fulfill({ contentType: 'text/html', body: 'ok' }); });
  return reached;
}

const signedIn = async (page: Page) => (await page.context().cookies()).some((cookie) => cookie.name.includes('auth-token'));
const linkHash = (type: string) => `#access_token=${jwt}&refresh_token=r1&expires_in=3600&token_type=bearer&type=${type}`;

for (const [type, next, landing] of [['signup', '', '/dashboard'], ['recovery', '?next=/login/new-password', '/login/new-password']]) {
  test(`a ${type} link opened in a fresh browser asks first, then goes to ${landing}`, async ({ page }) => {
    const reached = await fakeLink(page, landing);
    await page.goto(`/auth/callback${next}${linkHash(type)}`);
    await expect(page.getByText('student@example.com')).toBeVisible();
    expect(await signedIn(page)).toBe(false);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect.poll(() => reached.path).toBe(landing);
    expect(await signedIn(page)).toBe(true);
  });
}

test('a link this browser asked for signs in without asking', async ({ page }) => {
  const reached = await fakeLink(page, '/dashboard');
  await page.goto('/login');
  await page.getByLabel('Email').fill('Student@example.com');
  await page.getByLabel('Password').fill('a-long-password');
  await page.getByLabel('Birth month').selectOption('3');
  await page.getByLabel('Birth year').selectOption('2008');
  await page.getByRole('checkbox', { name: /I agree/ }).check();
  await page.locator('form').getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByRole('status')).toContainText('finish signing up');
  await page.goto(`/auth/callback${linkHash('signup')}`);
  await expect.poll(() => reached.path).toBe('/dashboard');
  expect(await signedIn(page)).toBe(true);
});

test('turning down someone else’s link leaves the browser signed out', async ({ page }) => {
  await fakeLink(page, '/dashboard');
  await page.goto(`/auth/callback${linkHash('signup')}`);
  await page.getByRole('button', { name: 'That’s not me' }).click();
  await expect(page).toHaveURL(/\/login\?mode=login/);
  expect(await signedIn(page)).toBe(false);
});

test('only a recent email-link sign-in may set a new password', () => {
  const now = 2_000_000_000_000;
  const at = (method: string, secondsAgo: number) => [{ method, timestamp: now / 1000 - secondsAgo }];
  expect(cameFromRecentEmailLink(at('otp', 60), now)).toBe(true);
  expect(cameFromRecentEmailLink(at('recovery', 60), now)).toBe(true);
  expect(cameFromRecentEmailLink(at('password', 60), now)).toBe(false);
  expect(cameFromRecentEmailLink(at('oauth', 60), now)).toBe(false);
  expect(cameFromRecentEmailLink(at('otp', 7200), now)).toBe(false);
  expect(cameFromRecentEmailLink(undefined, now)).toBe(false);
});

test('a too-long password is not reported as a bad email', () => {
  expect(authMessage({ code: 'validation_failed', message: 'Password cannot be longer than 72 characters' })).toContain('72');
});

test('an expired email link goes back to log in with a message', async ({ page }) => {
  await fakeAuth(page);
  await page.goto('/auth/callback?error=access_denied&error_code=otp_expired');
  await expect(page.locator('form').getByRole('alert')).toContainText('didn’t work');
});
