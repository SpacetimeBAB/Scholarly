// Login screen: modes, plain-language errors, password reset and Google's honest state. Supabase is faked at the network.
import { test, expect, type Page } from '@playwright/test';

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
  await expect(page.getByRole('heading', { name: 'Join us to understand all this jargon' })).toBeVisible();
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
