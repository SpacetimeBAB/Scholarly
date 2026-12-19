import { test, expect } from '@playwright/test';
import { resetTestUser } from './helpers/reset-test-user';

test.beforeEach(async ({ page }) => resetTestUser(page));

test('student journey from place selection to saved researcher', async ({ page }) => {
  let recommendationBody: Record<string, unknown> | null = null;
  page.on('request', (request) => {
    if (request.url().includes('/api/recommendations') && request.method() === 'POST') {
      recommendationBody = request.postDataJSON() as Record<string, unknown>;
    }
  });

  await page.goto('/dashboard/researchers');
  await expect(page.getByRole('heading', { name: 'Find researchers' })).toBeVisible();
  await page.getByRole('button', { name: 'City or ZIP' }).click();
  await expect(page.getByText('Only a coarse area is saved')).toBeVisible();
  await page.getByLabel('City or ZIP code').fill('Miami');
  await expect(page.getByRole('option', { name: 'Miami, FL' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('option', { name: 'Miami, FL' }).click();
  await expect(page.locator('[data-researcher-id]').first()).toBeVisible({ timeout: 30_000 });
  expect(recommendationBody).toBeTruthy();
  expect(recommendationBody).toHaveProperty('placeId');
  expect(recommendationBody).not.toHaveProperty('latitude');
  expect(recommendationBody).not.toHaveProperty('longitude');

  await page.locator('[data-researcher-id]').first().click();
  await expect(page.getByText('Last seen at')).toBeVisible();
  await page.getByRole('button', { name: 'Save researcher' }).click();
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByTestId('saved-researcher-count')).toHaveText('1');
  await page.getByRole('link', { name: 'Open saved researchers' }).click();
  await expect(page.getByTestId('saved-researcher-row')).toHaveCount(1);
  await page.getByTestId('saved-view').getByRole('link', { name: 'Find researchers' }).click();
  await page.getByRole('button', { name: 'Remove my location' }).click();
  await expect(page.getByRole('button', { name: 'Use my location' })).toBeVisible();
});
