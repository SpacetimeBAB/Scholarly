import { test, expect } from '@playwright/test';

test('authenticated dashboard and Find navigation smoke test', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  let recommendationRequests = 0;
  let recommendationInstitutionIds: string[] = [];
  let workerStatus = 0;
  let workerContentType = '';

  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes('/api/recommendations') && request.method() === 'GET') {
      recommendationRequests += 1;
    }
  });
  page.on('response', (response) => {
    if (response.url().endsWith('/maplibre/maplibre-gl-worker.mjs')) {
      workerStatus = response.status();
      workerContentType = response.headers()['content-type'] ?? '';
    }
  });
  page.on('response', async (response) => {
    if (!response.url().includes('/api/recommendations') || response.request().method() !== 'POST') return;
    const body = await response.json().catch(() => null) as { recommendations?: Array<{ institution?: { id?: string } }> } | null;
    recommendationInstitutionIds = (body?.recommendations ?? [])
      .map((item) => item.institution?.id)
      .filter((id): id is string => Boolean(id));
  });

  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /Good to see you/ })).toBeVisible();

  await page.getByRole('link', { name: 'Researchers', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Find researchers' })).toBeVisible();
  await expect(page.locator('[class*="researcherList"] button').first()).toBeVisible({ timeout: 30_000 });
  expect(await page.locator('[class*="researcherList"] button').count()).toBeGreaterThan(0);
  await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 30_000 });
  expect(await page.locator('.maplibregl-canvas').count()).toBe(1);
  await expect.poll(() => recommendationInstitutionIds.length).toBeGreaterThan(0);
  expect(Number(await page.locator('[aria-label="Map preview"]').getAttribute('data-institution-count')))
    .toBe(new Set(recommendationInstitutionIds).size);
  expect(workerStatus).toBe(200);
  expect(workerContentType).toContain('javascript');

  recommendationRequests = 0;
  const firstInstitution = await page.locator('[data-testid="institution-label"]').first().textContent();
  await page.locator('[class*="researcherList"] button').first().click();
  await expect(page.locator('[aria-label="Map preview"]')).toHaveAttribute('data-selected-institution', '');
  expect(firstInstitution).toBeTruthy();
  await page.locator('.maplibregl-canvas').hover();
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(500);
  expect(recommendationRequests).toBe(0);
  await page.getByRole('button', { name: 'Back to results' }).click();
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Good to see you/ })).toBeVisible();
  for (let visit = 0; visit < 5; visit += 1) {
    await page.getByRole('link', { name: 'Researchers', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Find researchers' })).toBeVisible();
    await expect(page.locator('[class*="researcherList"] button').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.maplibregl-canvas')).toBeVisible({ timeout: 30_000 });
    expect(await page.locator('.maplibregl-canvas').count()).toBe(1);
    await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Good to see you/ })).toBeVisible();
  }
  await page.waitForTimeout(500);
  expect(recommendationRequests).toBe(0);
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
