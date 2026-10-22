import { test, expect } from '@playwright/test';
import type { Map as MapLibreMap } from 'maplibre-gl';

test.describe.configure({ retries: 1 });
test.use({ baseURL: 'http://localhost:3000', storageState: '.auth/user.json' });

const allowedHosts = new Set(['localhost', 'hehsrcwtyyjciekyvxxa.supabase.co', 'api.maptiler.com']);
type TestWindow = Window & { __map?: MapLibreMap };

test('Pass 3b map verification', async ({ page }) => {
  const consoleMessages: string[] = [];
  const pageErrors: string[] = [];
  const hostnames = new Set<string>();
  const recommendationResponses: Array<{ recommendations?: Array<{ id: string; institution: { id: string } }> }> = [];

  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') consoleMessages.push(`${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => hostnames.add(new URL(request.url()).hostname));
  page.on('response', async (response) => {
    if (!response.url().includes('/api/recommendations')) return;
    try {
      recommendationResponses.push(await response.json() as { recommendations?: Array<{ id: string; institution: { id: string } }> });
    } catch {
      // The assertion below reports a missing recommendation response.
    }
  });

  async function openFind() {
    await page.goto('/dashboard/researchers');
    await expect(page.getByRole('heading', { name: 'Find researchers' })).toBeVisible();
    await expect(page.locator('[class*="researcherList"] button').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.maplibregl-map')).toHaveCount(1);
    await expect.poll(async () => page.evaluate(() => Boolean((window as TestWindow).__map))).toBe(true);
  }

  await openFind();
  await expect.poll(() => recommendationResponses.length).toBeGreaterThan(0);
  const recommendations = recommendationResponses.at(-1)?.recommendations ?? [];
  expect(recommendations.length).toBeGreaterThan(0);
  const expectedInstitutionIds = new Set(recommendations.map((item) => item.institution.id));
  await expect.poll(async () => page.evaluate(() => [...new Set(
    (window as TestWindow).__map?.querySourceFeatures('institutions').map((feature) => String(feature.properties?.institutionId)) ?? [],
  )].sort())).toEqual([...expectedInstitutionIds].sort());

  const firstRow = page.locator('[class*="researcherList"] button').first();
  const selectedId = await firstRow.getAttribute('data-researcher-id');
  const fallbackSelectedId = recommendations[0]?.id;
  const researcherId = selectedId ?? fallbackSelectedId;
  expect(researcherId).toBeTruthy();
  await firstRow.click();
  await expect(page).toHaveURL(new RegExp(`[?&]researcher=${researcherId}`));
  await expect(page.getByRole('button', { name: 'Back to results' })).toBeVisible();
  await expect.poll(async () => page.evaluate(() => {
    const map = (window as TestWindow).__map;
    return map?.getCenter().lng;
  })).not.toBeUndefined();

  await page.getByRole('button', { name: 'Back to results' }).click();
  const pin = await page.evaluate(() => {
    const map = (window as TestWindow).__map;
    const feature = map?.queryRenderedFeatures({ layers: ['institution-circles'] })[0];
    if (!map || !feature || feature.geometry.type !== 'Point') return null;
    const point = map.project(feature.geometry.coordinates as [number, number]);
    const rect = map.getCanvas().getBoundingClientRect();
    return { x: rect.left + point.x, y: rect.top + point.y };
  });
  expect(pin).not.toBeNull();
  await page.mouse.click(pin!.x, pin!.y);
  await expect(page.locator('[class*="institutionChip"]')).toHaveCount(2);
  const filteredInstitution = await page.locator('[class*="institutionChip"]').first().innerText();
  expect(filteredInstitution).toContain('Showing:');
  expect(await page.locator('[class*="resultsHeader"]').innerText()).toContain('Showing:');

  const filteredRow = page.locator('[class*="researcherList"] button').first();
  await filteredRow.hover();
  await expect.poll(() => filteredRow.evaluate((element) => element.getAttribute('style'))).toContain('border-color: var(--teal-ink)');
  await page.getByRole('button', { name: 'Clear institution filter' }).first().click();
  const unfilteredRow = page.locator('[class*="researcherList"] button').first();
  await unfilteredRow.hover();
  const hoveredPinState = await page.evaluate(() => (window as TestWindow).__map?.getPaintProperty('institution-circles', 'circle-radius'));
  expect(JSON.stringify(hoveredPinState)).toContain('13');
  const mapPin = await page.evaluate(() => {
    const map = (window as TestWindow).__map;
    const feature = map?.queryRenderedFeatures({ layers: ['institution-circles'] })[0];
    if (!map || !feature || feature.geometry.type !== 'Point') return null;
    const point = map.project(feature.geometry.coordinates as [number, number]);
    const rect = map.getCanvas().getBoundingClientRect();
    return { x: rect.left + point.x, y: rect.top + point.y };
  });
  await page.mouse.move(mapPin!.x, mapPin!.y);
  await expect.poll(() => page.locator('[class*="researcherList"] button').first().evaluate((element) => element.getAttribute('style'))).toContain('border-color: var(--teal-ink)');

  await page.goto(`/dashboard/researchers?researcher=${researcherId}`);
  await expect(page.getByRole('button', { name: 'Back to results' })).toBeVisible();

  const beforeMapRequestCount = recommendationResponses.length;
  await page.evaluate(() => {
    (window as TestWindow).__map?.panBy([100, 0]);
    (window as TestWindow).__map?.zoomIn();
  });
  await page.waitForTimeout(800);
  expect(recommendationResponses.length).toBe(beforeMapRequestCount);

  for (let visit = 0; visit < 5; visit += 1) {
    await page.getByRole('link', { name: 'Home', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Good to see you/ })).toBeVisible();
    await page.getByRole('link', { name: 'Find researchers' }).click();
    await expect(page.locator('.maplibregl-map')).toHaveCount(1);
  }

  await page.route('**/*api.maptiler.com/**', (route) => route.abort());
  await page.reload();
  await expect(page.locator('[class*="researcherList"] button').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/map (style|tiles) could not be loaded/i)).toBeVisible();
  await page.unroute('**/*api.maptiler.com/**');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dashboard/researchers');
  await expect(page.locator('[class*="researcherList"] button').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('[class*="researcherList"] button').first().click();
  expect(await page.evaluate(() => (window as TestWindow).__map?.isMoving())).toBe(false);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard/researchers');
  await expect(page.getByRole('tab', { name: 'List' })).toBeVisible();
  await page.locator('[class*="researcherList"] button').first().click();
  await page.getByRole('tab', { name: 'Map' }).click();
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  const canvasBox = await page.locator('.maplibregl-canvas').boundingBox();
  expect(canvasBox?.width).toBeGreaterThan(0);
  expect(canvasBox?.height).toBeGreaterThan(0);

  for (const hostname of hostnames) expect(allowedHosts.has(hostname)).toBe(true);
  console.log(JSON.stringify({ consoleMessages, pageErrors, hostnames: [...hostnames] }));
});
