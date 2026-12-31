// "Change password" at the bottom of Profile. Supabase is faked at the network.
import { test, expect, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

// Signs the browser in with an account that has these sign-in providers; returns what was sent to Supabase auth
async function signedIn(page: Page, providers: string[]) {
  const user = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'student@example.com', app_metadata: { providers }, user_metadata: { age_ok: true, terms_ok: '2026-12-28T00:00:00.000Z' } };
  const session = { access_token: `${part({ alg: 'HS256' })}.${part({ sub: 'u1', exp: 4102444800, amr: [{ method: providers.includes('email') ? 'password' : 'oauth', timestamp: 1 }] })}.sig`, refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user };
  const sent: { path: string; method: string; body: Record<string, unknown> }[] = [];
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0];
  await page.addInitScript((cookie) => { if (!document.cookie.includes('auth-token')) document.cookie = cookie; }, `sb-${ref}-auth-token=base64-${part(session)}; path=/`);
  // An account that has already picked a research area, so the welcome question stays out of the way
  const research = { updated_at: '2026-01-01T00:00:00.000Z', content: { onboarded: true, interests: [{ id: 'physics/optics', field: 'Physics', subfield: 'Optics', label: 'Optics' }], activeId: 'physics/optics', note: '' } };
  await page.route('**/rest/v1/**', (route) => {
    const url = new URL(route.request().url());
    const saved = url.pathname.endsWith('/student_saves') && url.searchParams.get('kind') === 'eq.research';
    return route.fulfill({ headers: cors, json: saved ? [research] : url.pathname.endsWith('/profiles') ? [{ has_completed_onboarding: true }] : [] });
  });
  await page.route('**/auth/v1/**', (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const path = new URL(request.url()).pathname;
    const body = request.postData() ? request.postDataJSON() : {};
    sent.push({ path, method: request.method(), body });
    if (path.endsWith('/token')) {
      return body.password === 'old-password'
        ? route.fulfill({ headers: cors, json: session })
        : route.fulfill({ status: 400, headers: cors, json: { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' } });
    }
    return route.fulfill({ headers: cors, json: user });
  });
  return sent;
}

const open = async (page: Page) => {
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Change password' }).click();
  return page.getByRole('dialog', { name: 'Change your password' });
};

test('a wrong current password changes nothing; the right one saves the new one', async ({ page }) => {
  const sent = await signedIn(page, ['email']);
  const dialog = await open(page);
  await dialog.getByLabel('Current password').fill('not-it');
  await dialog.getByLabel('New password').fill('a-new-password');
  await dialog.getByRole('button', { name: 'Save password' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Your current password isn’t right.');
  expect(sent.filter((call) => call.method === 'PUT')).toHaveLength(0);

  await dialog.getByLabel('Current password').fill('old-password');
  await dialog.getByRole('button', { name: 'Save password' }).click();
  await expect(dialog.getByRole('heading', { name: 'Password changed' })).toBeVisible();
  expect(sent.find((call) => call.method === 'PUT')?.body).toMatchObject({ password: 'a-new-password', current_password: 'old-password' });
});

test('an account that only uses Google is told there is no password here', async ({ page }) => {
  await signedIn(page, ['google']);
  const dialog = await open(page);
  await expect(dialog.getByRole('status')).toContainText('there’s no Scholarly password to change');
  await expect(dialog.getByLabel('New password')).toHaveCount(0);
});

test('pressing Escape while it saves doesn’t lose the dialog', async ({ page }) => {
  await signedIn(page, ['email']);
  let answer = () => {};
  const held = new Promise<void>((resolve) => { answer = resolve; });
  await page.route('**/auth/v1/token**', async (route) => { await held; await route.fallback(); });
  const dialog = await open(page);
  await dialog.getByLabel('Current password').fill('old-password');
  await dialog.getByLabel('New password').fill('a-new-password');
  await dialog.getByRole('button', { name: 'Save password' }).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  answer();
  await expect(dialog.getByRole('heading', { name: 'Password changed' })).toBeVisible();
});
