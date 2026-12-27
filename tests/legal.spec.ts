// Privacy Policy and Terms: they open signed out, and are linked from Home, About and the login card.
import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

for (const [path, title] of [['/privacy', 'Privacy Policy'], ['/terms', 'Terms of Service']]) {
  test(`${title} opens signed out with working jump links`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole('link', { name: 'help@bescholarly.org' }).first()).toHaveAttribute('href', 'mailto:help@bescholarly.org');
    for (const link of await page.getByRole('navigation', { name: 'On this page' }).getByRole('link').all()) {
      await expect(page.locator((await link.getAttribute('href'))!)).toHaveCount(1);
    }
  });
}

test('Home, About and the sign-up card link to both pages', async ({ page }) => {
  for (const path of ['/', '/about', '/login']) {
    await page.goto(path);
    await expect(page.locator('a[href="/privacy"]')).toBeVisible();
    await expect(page.locator('a[href="/terms"]')).toBeVisible();
  }
});
