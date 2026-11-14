import { test, expect } from '@playwright/test';
import { resetTestUser } from './helpers/reset-test-user';

test.beforeEach(async ({ page }) => {
  await resetTestUser(page);
  await page.goto('/dashboard/researchers');
  await page.getByRole('button', { name: 'City or ZIP' }).click();
  await page.getByLabel('City or ZIP code').fill('Miami');
  await page.getByRole('option', { name: 'Miami, FL' }).click();
  await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 30_000 });
});

test('saved location survives Find and Saved researchers switches', async ({ page }) => {
  const recommendationPosts: string[] = [];
  const profileWrites: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/recommendations') && request.method() === 'POST') recommendationPosts.push(request.url());
    if (request.url().includes('/rest/v1/profiles') && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method())) profileWrites.push(request.url());
  });

  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation({ latitude: 25.7617, longitude: -80.1918 });
  await page.goto('/dashboard/researchers');
  await expect(page.getByRole('heading', { name: 'Find researchers' })).toBeVisible();
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => {
    return (window as Window & { __mapCircleReady?: boolean }).__mapCircleReady ? 1 : 0;
  })).toBe(1);
  recommendationPosts.length = 0;
  profileWrites.length = 0;
  for (let index = 0; index < 3; index += 1) {
    await page.getByRole('link', { name: 'Home', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Good to see you/ })).toBeVisible();
    await page.getByRole('link', { name: 'Open saved researchers' }).click();
    await expect(page.getByRole('heading', { name: 'Saved researchers' })).toBeVisible();
    await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => {
      return (window as Window & { __mapCircleReady?: boolean }).__mapCircleReady ? 1 : 0;
    })).toBe(1);
    await page.locator('a[href="/dashboard/researchers"]').last().click();
    await expect(page.getByRole('heading', { name: 'Find researchers' })).toBeVisible();
    await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => {
      return (window as Window & { __mapCircleReady?: boolean }).__mapCircleReady ? 1 : 0;
    })).toBe(1);
  }
  expect(recommendationPosts).toHaveLength(0);
  expect(profileWrites).toHaveLength(0);
});
