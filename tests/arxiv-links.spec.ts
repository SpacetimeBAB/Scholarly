import { test, expect } from '@playwright/test';

// Swapped arXiv links, opened by someone with no account. These ask the real OpenAlex.
for (const path of ['/abs/2501.12345', '/pdf/2501.12345v2']) {
  test(`${path} opens the paper in the reader with working notes`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.headers()['content-security-policy']).toContain("script-src 'self' 'nonce-"); // the proxy runs despite the dot
    await expect(page.getByRole('heading', { level: 1, name: 'The Doubly Librating Plutinos' })).toBeVisible();
    await expect(page).toHaveTitle('The Doubly Librating Plutinos · Scholarly');
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'The Doubly Librating Plutinos');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{40,}/);
    await expect(page.getByRole('dialog')).toHaveCount(0); // no Welcome screen in the way
    await page.getByLabel('Your notes on this paper').fill('Plutinos librate.');
    await page.reload();
    await expect(page.getByLabel('Your notes on this paper')).toHaveValue('Plutinos librate.');
  });
}

test('an old-style ID opens too', async ({ page }) => {
  await page.goto('/abs/hep-th/9711200');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/large.?N limit/i);
});

for (const [path, heading, arxiv] of [
  ['/abs/not-a-paper', 'That doesn’t look like an arXiv ID.', 'https://arxiv.org'],
  ['/pdf/9999.99999v3', 'That doesn’t look like an arXiv ID.', 'https://arxiv.org'],
  ['/abs/2512.99999v3', 'We couldn’t find this paper.', 'https://arxiv.org/abs/2512.99999v3'],
] as const) {
  test(`${path} shows a calm notice with ways onward`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole('link', { name: /arXiv ↗/ })).toHaveAttribute('href', arxiv);
    await expect(page.getByRole('link', { name: 'Search Papers' })).toHaveAttribute('href', '/papers');
  });
}
