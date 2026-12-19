import { test, expect } from '@playwright/test';
import { resetTestUser } from './helpers/reset-test-user';

test.beforeEach(async ({ page }) => {
  await resetTestUser(page);
  await page.goto('/dashboard/researchers');
  await page.getByRole('button', { name: 'City or ZIP' }).click();
  await page.getByLabel('City or ZIP code').fill('Miami');
  await page.getByRole('option', { name: 'Miami, FL' }).click();
  await expect(page.locator('[data-researcher-id]').first()).toBeVisible({ timeout: 30_000 });
});

test('Saved views use their own data and controls', async ({ page }) => {
  const consoleErrors: string[] = [];
  const consoleWarnings: string[] = [];
  const consoleLogs: string[] = [];
  const savedResponses: Array<{ method: string; status: number; bytes: number; rows: number; fields: string[] }> = [];
  const openAlexBrowserRequests: string[] = [];
  const deleteRequests: string[] = [];
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('console', (message) => { if (message.type() === 'warning') consoleWarnings.push(message.text()); });
  page.on('console', (message) => { if (message.type() === 'log') consoleLogs.push(message.text()); });
  page.on('request', (request) => {
    if (request.url().includes('api.openalex.org')) openAlexBrowserRequests.push(request.url());
    if (request.method() === 'DELETE' && request.url().includes('rest/v1/recent_searches')) deleteRequests.push(request.url());
  });
  page.on('response', async (response) => {
  if (!response.url().includes('/api/saved-researchers')) return;
  const text = await response.text().catch(() => '');
  let body: { researchers?: Array<Record<string, unknown>> } | null = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  savedResponses.push({
    method: response.request().method(),
    status: response.status(),
    bytes: text.length,
    rows: body?.researchers?.length ?? 0,
    fields: Object.keys(body?.researchers?.[0] ?? {}),
  });
});

  await page.goto('/dashboard/researchers');
  await expect(page.locator('[data-researcher-id]').first()).toBeVisible({ timeout: 30_000 });
  console.log(JSON.stringify({ savedIdsBeforeSave: await page.locator('[data-researcher-id]').evaluateAll((rows) => rows.slice(0, 3).map((row) => row.getAttribute('data-researcher-id'))) }));
  for (let index = 0; index < 3; index += 1) {
    await page.locator('[data-researcher-id]').nth(index).click();
    console.log(JSON.stringify(savedResponses));
    const saveButton = page.getByRole('button', { name: /Save researcher|Unsave researcher/ });
    if ((await saveButton.textContent()) === 'Save researcher') await saveButton.click();
    await page.getByRole('button', { name: 'Back to results' }).click();
  }

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByTestId('saved-researcher-count')).toHaveText('3');
  const homeResearcherCount = Number(await page.getByTestId('saved-researcher-count').textContent());
  await page.getByRole('link', { name: 'Open saved researchers' }).click();
  await expect(page).toHaveURL(/\/dashboard\/researchers\?view=saved/);
  const firstSavedOpenAlexCount = openAlexBrowserRequests.length;
  await expect(page.getByTestId('saved-view')).toBeVisible();
  await expect(page.locator('[data-testid="saved-view"] [data-researcher-id]')).toHaveCount(0);
  await expect(page.locator('[data-testid="saved-researcher-row"]')).toHaveCount(homeResearcherCount);
  await expect(page.locator('#radius, #topic-search, button:has-text("City or ZIP")')).toHaveCount(0);
  const savedOrigin = await page.getByLabel('Map preview').getAttribute('data-origin');
  const savedInstitutionNames = await page.locator('[data-testid="saved-researcher-row"] small').allTextContents();
await expect(page.getByLabel('Map preview')).toHaveAttribute(
  'data-institution-count',
  String(new Set(savedInstitutionNames).size),
);  await page.locator('[data-testid="saved-researcher-row"]').first().getByRole('button').first().click();
  await expect(page.getByRole('button', { name: 'Back to results' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to results' }).click();
  expect(await page.getByLabel('Map preview').getAttribute('data-origin')).toBe(savedOrigin);
  const firstSavedResponseCount = savedResponses.length;
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await page.getByRole('link', { name: 'Open saved researchers' }).click();
  expect(openAlexBrowserRequests.length - firstSavedOpenAlexCount).toBe(0);
  expect(savedResponses.length - firstSavedResponseCount).toBe(0);
  const populatedSavedResponse = savedResponses.find((response) => response.rows > 0);
  expect(populatedSavedResponse).toMatchObject({ status: 200 });
  expect(populatedSavedResponse?.fields).toEqual(expect.arrayContaining(['researcher_id', 'name', 'institution_name', 'saved_at', 'researcher']));

  const rowBeforeUnsave = page.locator('[data-testid="saved-researcher-row"]').first();
  await rowBeforeUnsave.getByRole('button', { name: 'Unsave' }).click();
  await expect(page.locator('[data-testid="saved-researcher-row"]')).toHaveCount(homeResearcherCount - 1);
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByTestId('saved-researcher-count')).toHaveText(String(homeResearcherCount - 1));

  await page.getByRole('link', { name: 'Open saved researchers' }).click();
  await page.route('/api/saved-researchers*', async (route) => {
    const response = await route.fetch();
    const body = await response.json() as { researchers: Array<Record<string, unknown>> };
    body.researchers.push({ researcher_id: 'A000000000000000', name: 'Missing saved researcher', institution_name: 'Stored institution', saved_at: new Date().toISOString(), researcher: null });
    await route.fulfill({ response, json: body });
  });
  await page.goto('/dashboard/researchers?view=saved');
  await expect(page.getByText('Missing saved researcher')).toBeVisible();
  await expect(page.getByText('Details unavailable')).toBeVisible();
  await page.unroute('/api/saved-researchers*');
  while (await page.locator('[data-testid="saved-researcher-row"]').count()) {
    const rows = page.locator('[data-testid="saved-researcher-row"]');
    const count = await rows.count();
    await rows.first().getByRole('button', { name: 'Unsave' }).click({ force: true });
    await expect(rows).toHaveCount(count - 1);
  }
  await expect(page.getByText('No saved researchers yet.')).toBeVisible();

  await page.goto('/dashboard/papers');
  await page.getByLabel('Search OpenAlex papers').fill('early dark energy');
  await expect(page.locator('.paperResults .resultItem').first()).toBeVisible({ timeout: 30_000 });
  const paperSave = page.locator('.paperResults .resultItem').first().getByRole('button', { name: 'Save' });
  if (await paperSave.count()) await paperSave.click();
  await page.getByRole('link', { name: 'Saved papers' }).click();
  await expect(page).toHaveURL(/\/dashboard\/papers\?view=saved/);
  await expect(page.getByTestId('saved-view')).toBeVisible();
  await expect(page.locator('.paperResults .resultItem').first()).toBeVisible();
  while (await page.locator('.paperResults .resultItem').count()) {
    await page.locator('.paperResults .resultItem').first().getByRole('button', { name: 'Unsave' }).click();
  }
  await expect(page.getByText('No saved papers yet.')).toBeVisible();
  expect(openAlexBrowserRequests.length).toBe(firstSavedOpenAlexCount);

  await page.goto('/dashboard/researchers');
  await expect(page.locator('[data-researcher-id]').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-researcher-id]').first().click();
  await page.route('**/rest/v1/saved_researchers*', (route) => route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'SC200', message: 'cap' }) }));
  await page.getByRole('button', { name: 'Save researcher' }).click();
  await expect(page.getByRole('alert')).toHaveText('You can save up to 200 items. Remove one before saving another.');
  await page.unroute('**/rest/v1/saved_researchers*');
  await page.getByRole('button', { name: 'Back to results' }).click();

  const query = 'recents regression';
  await page.getByRole('link', { name: 'Papers', exact: true }).click();
  await page.getByLabel('Search OpenAlex papers').fill(query);
  await expect(page.locator('.paperResults')).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Search OpenAlex papers').fill(query);
  await page.waitForTimeout(800);
  expect(deleteRequests).toHaveLength(0);
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.locator('.searchTrail a').first()).toHaveText(query);

  console.log(JSON.stringify({ savedResponses, firstSavedOpenAlexCount, consoleErrors }));
  expect(consoleErrors).toEqual([]);
});
