import { test, expect } from '@playwright/test';
import { formatOpenAlexFailureLog } from '../src/lib/openalex/client';

test('failure logs are sanitized', () => {
  const key = 'test-secret-key';
  const originalKey = process.env.OPENALEX_API_KEY;
  process.env.OPENALEX_API_KEY = key;
  const line = formatOpenAlexFailureLog('works', 'network', null, 123);
  expect(line).not.toContain('api_key');
  expect(line).not.toContain(key);
  expect(line).toBe('openalex_fail endpoint=works kind=network status=none ms=123');
  process.env.OPENALEX_API_KEY = originalKey;
});

test('bad response logs include a bounded sanitized detail', () => {
  const key = 'detail-secret';
  const originalKey = process.env.OPENALEX_API_KEY;
  process.env.OPENALEX_API_KEY = key;
  const detail = `api_key=${key} ${'x'.repeat(200)} https://api.openalex.org/works`;
  const line = formatOpenAlexFailureLog('works-batch', 'bad_response', 400, 123, detail);
  expect(line).toContain('detail=');
  expect(line.length).toBeLessThan(260);
  expect(line).not.toContain(key);
  expect(line).not.toContain('api_key');
  process.env.OPENALEX_API_KEY = originalKey;
});

test('Find shows a friendly provider error and retries once', async ({ page }) => {
  let recommendationRequests = 0;
  await page.route('https://api.openalex.org/**', (route) => route.abort());
  await page.route('**/api/recommendations', async (route) => {
    recommendationRequests += 1;
    await route.fulfill({
      status: 502,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Research data is temporarily unavailable.' }),
    });
  });

  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation({ latitude: 25.7617, longitude: -80.1918 });
  await page.goto('/dashboard/researchers');
  await expect(page.getByRole('heading', { name: 'Find researchers' })).toBeVisible();
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Research data is busy right now. Try again in a moment.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  expect(recommendationRequests).toBe(1);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.poll(() => recommendationRequests).toBe(2);
});
