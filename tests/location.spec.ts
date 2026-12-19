import { test, expect } from '@playwright/test';
import { resetTestUser, seedTestLocation } from './helpers/reset-test-user';

type DebugMap = {
  getSource: (id: string) => { serialize: () => { data?: { features?: Array<{ geometry?: { coordinates?: unknown } }> } } } | undefined;
  getLayer: (id: string) => unknown;
};

async function expectSavedLocation(page: import('@playwright/test').Page) {
  await expect(page.getByText('Searching near Miami, FL')).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const map = (window as Window & { __map?: DebugMap }).__map;
    const marker = map?.getSource('your-area-marker')?.serialize().data?.features?.[0]?.geometry?.coordinates;
    const circle = map?.getSource('your-area-circle')?.serialize().data?.features?.[0]?.geometry?.coordinates;
    return {
      marker: Array.isArray(marker) && marker.length === 2,
      circle: Array.isArray(circle) && Array.isArray(circle[0]) && circle[0].length > 10,
      layer: Boolean(map?.getLayer('your-area-circle-fill')),
    };
  }), { timeout: 10_000 }).toEqual({ marker: true, circle: true, layer: true });
}

test.beforeEach(async ({ page }) => {
  await resetTestUser(page);
  await seedTestLocation(page);
});

test('saved location renders on reload and dashboard navigation without writes or geolocation', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile-webkit', 'Desktop navigation coverage runs in the desktop project.');
  const locationBodies: Array<Record<string, unknown>> = [];
  const profileWrites: string[] = [];
  await page.addInitScript(() => {
    const original = navigator.geolocation.getCurrentPosition;
    navigator.geolocation.getCurrentPosition = (...args) => {
      (window as Window & { __geolocationCalled?: boolean }).__geolocationCalled = true;
      return original.apply(navigator.geolocation, args);
    };
  });
  page.on('request', (request) => {
    if (request.url().includes('/api/recommendations') && request.method() === 'POST') {
      locationBodies.push((request.postDataJSON() ?? {}) as Record<string, unknown>);
    }
    if (request.url().includes('/rest/v1/profiles') && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method())) {
      profileWrites.push(request.url());
    }
  });

  await page.goto('/dashboard/researchers?view=map');
  await expectSavedLocation(page);
  await page.reload();
  await expectSavedLocation(page);

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await page.getByRole('link', { name: 'Open saved researchers' }).click();
  await expectSavedLocation(page);
  await page.getByTestId('saved-view').getByRole('link', { name: 'Find researchers' }).click();
  await expectSavedLocation(page);
  await page.getByRole('link', { name: 'Papers', exact: true }).click();
  await page.locator('a[href="/dashboard/researchers"]').first().click();
  await expectSavedLocation(page);

  if (testInfo.project.name !== 'mobile-webkit') {
    const mapBox = await page.locator('.maplibregl-canvas').boundingBox();
    expect(mapBox).toBeTruthy();
    await page.waitForTimeout(700);
    await page.mouse.click(mapBox!.x + 100, mapBox!.y + 100, { button: 'right' });
    await page.getByRole('menuitem', { name: 'Search from here' }).click();
    await expect(page.getByRole('button', { name: 'Back to my area' })).toBeVisible();
    await page.getByRole('button', { name: 'Back to my area' }).click();
    await expectSavedLocation(page);
  }

  expect(locationBodies.every((body) => !('latitude' in body) && !('longitude' in body))).toBe(true);
  expect(profileWrites).toHaveLength(0);
  expect(await page.evaluate(() => (window as Window & { __geolocationCalled?: boolean }).__geolocationCalled)).toBeFalsy();

  await page.getByRole('button', { name: 'Remove my location' }).click();
  await expect(page.getByRole('button', { name: 'Use my location' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const map = (window as Window & { __map?: DebugMap }).__map;
    return map?.getSource('your-area-circle')?.serialize().data?.features?.length ?? -1;
  }), { timeout: 10_000 }).toBe(0);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Use my location' })).toBeVisible();
  expect(await page.getByText('Searching near Miami, FL').count()).toBe(0);
});

test('renders saved map data after a delayed style load', async ({ page }) => {
  await page.route('**/maps/**/style.json**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 4_000));
    await route.continue();
  });
  await page.goto('/dashboard/researchers?view=map');
  await expectSavedLocation(page);
  await page.reload();
  await expectSavedLocation(page);
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await page.getByRole('link', { name: 'Researchers', exact: true }).click();
  await expectSavedLocation(page);
});

test('location control gives phone users immediate and actionable feedback', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-webkit', 'This acceptance runs in the touch project.');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.context().grantPermissions(['geolocation']);
  await page.addInitScript(() => {
    const calls: unknown[] = [];
    (window as Window & { __geoCalls?: unknown[] }).__geoCalls = calls;
    navigator.geolocation.getCurrentPosition = (success, _error, options) => {
      calls.push({ active: navigator.userActivation.isActive, options });
      window.setTimeout(() => success({ coords: { latitude: 25.7617, longitude: -80.1918 } } as GeolocationPosition), 500);
    };
  });
  await page.goto('/dashboard/researchers?view=map');
  const button = page.getByTestId('use-location');
  await button.tap();
  await expect(button).toHaveText('Finding you…');
  await expect(page.getByText('Searching near Miami, FL')).toBeVisible({ timeout: 10_000 });
  const call = await page.evaluate(() => (window as Window & { __geoCalls?: Array<{ active: boolean; options: PositionOptions }> }).__geoCalls?.[0]);
  expect(call?.active).toBe(true);
  expect(call?.options).toMatchObject({ enableHighAccuracy: false, timeout: 15_000, maximumAge: 600_000 });
});

test('reports denied, timed-out, and in-app browser location failures', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_success, error) => error?.({ code: 1 } as GeolocationPositionError);
  });
  await page.goto('/dashboard/researchers?view=map');
  await page.getByTestId('use-location').click();
  await expect(page.getByTestId('location-error')).toContainText('Location permission is blocked');
  await expect(page.getByRole('button', { name: 'City or ZIP' })).toBeVisible();

  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_success, error) => error?.({ code: 3 } as GeolocationPositionError);
  });
  await page.reload();
  await page.getByTestId('use-location').click();
  await expect(page.getByTestId('location-error')).toContainText('timed out');

  await page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 FBAN/FB4A' }));
  await page.reload();
  await page.getByTestId('use-location').click();
  await expect(page.getByTestId('location-error')).toContainText('Open this page in Safari or Chrome');
});
