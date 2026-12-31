// Guide click counting: only known guides and buttons are accepted, other sites can't send, and a failure never reaches the reader.
import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('a click on a known guide and button is accepted without an account', async ({ request }) => {
  const res = await request.post('/api/guides/click', { data: { guide: 'how-to-email-a-professor', target: 'end' } });
  expect(res.status()).toBe(204);
});

test('unknown guides, buttons and other sites are refused', async ({ request }) => {
  expect((await request.post('/api/guides/click', { data: { guide: 'nope', target: 'end' } })).status()).toBe(400);
  expect((await request.post('/api/guides/click', { data: { guide: 'how-to-email-a-professor', target: 'nope' } })).status()).toBe(400);
  expect((await request.post('/api/guides/click', { data: { guide: 'how-to-email-a-professor', target: 'end' }, headers: { origin: 'https://example.com' } })).status()).toBe(403);
});

test('clicking the end button sends the count and still opens Researchers', async ({ page }) => {
  let body = '';
  await page.route('**/api/guides/click', (route) => { body = route.request().postDataBuffer()?.toString() ?? ''; return route.fulfill({ status: 204 }); });
  await page.goto('/guides/how-to-email-a-professor');
  await page.getByRole('link', { name: 'Find a researcher near you' }).last().click();
  await expect(page).toHaveURL(/\/researchers/);
  await expect.poll(() => body).not.toBe('');
  expect(JSON.parse(body)).toEqual({ guide: 'how-to-email-a-professor', target: 'end' });
});

test('a middle click, which opens a new tab, is counted too', async ({ page }) => {
  let sent = 0;
  await page.route('**/api/guides/click', (route) => { sent += 1; return route.fulfill({ status: 204 }); });
  await page.goto('/guides/how-to-email-a-professor');
  await page.getByRole('link', { name: 'Find a researcher near you' }).last().click({ button: 'middle' });
  await expect.poll(() => sent).toBe(1);
});

test('the paper-reading guide counts its button and still opens Papers', async ({ page }) => {
  let body = '';
  await page.route('**/api/guides/click', (route) => { body = route.request().postDataBuffer()?.toString() ?? ''; return route.fulfill({ status: 204 }); });
  await page.goto('/guides/how-to-read-a-research-paper');
  await page.getByRole('link', { name: 'Find a first paper', exact: true }).click();
  await expect(page).toHaveURL(/\/papers/);
  await expect.poll(() => body).not.toBe('');
  expect(JSON.parse(body)).toEqual({ guide: 'how-to-read-a-research-paper', target: 'end' });
});

test('the Privacy Policy says what is counted', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByText('we count how many times each button that leads into Scholarly is clicked')).toBeAttached();
});
