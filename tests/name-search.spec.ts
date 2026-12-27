import { test, expect } from '@playwright/test';

// The name search and "Show 3 more", with every research answer faked.
const PREFS = { onboarded: true, interests: [{ id: 'x', field: 'Biology', subfield: 'Genetics', label: 'Genetics' }], activeId: 'x', note: '', location: { geohash: '9q9hv', label: 'Palo Alto, CA' }, drafts: {}, terms: [], reads: [], ai: { day: '2026-12-27', used: 0 }, byoKey: null };
const institution = { id: 'I1', name: 'Test University', lat: 37.4, lng: -122.1 };
const nearby = Array.from({ length: 10 }, (_, i) => ({ id: `A${i + 1}`, name: `Nearby Person ${i + 1}`, institution, topics: [], matchScore: 1, matchReasons: [], distanceKm: 5, recentWorks: 2, affiliationLastSeenYear: 2026 }));

test.beforeEach(async ({ page }) => {
  await page.addInitScript((prefs) => localStorage.setItem('scholarly.preferences.v1', JSON.stringify(prefs)), PREFS);
  await page.route('**/api/recommendations', (route) => route.fulfill({ json: { recommendations: nearby } }));
  await page.route('**/api/papers/**', (route) => route.fulfill({ json: { results: [] } }));
  await page.route('**/api/researchers/*', (route) => route.fulfill({ json: { name: 'Far Away', institution: null, topics: ['Genomics'], affiliationLastSeenYear: null, recentPublications: [], topPublications: [], links: { openalex: 'https://openalex.org/A99' } } }));
  await page.route('**/api/researchers/suggest?*', (route) => route.fulfill({ json: { results: route.request().url().includes('nobody') ? [] : [{ id: 'A99', name: 'Far Away', affiliation: 'Elsewhere, NZ', works: 12 }] } }));
});

test('a name opens that profile, and clearing returns to the nearby list', async ({ page }) => {
  await page.goto('/researchers');
  const box = page.getByRole('combobox', { name: 'Search researchers by name' });
  await expect(page.getByText('Nearby Person 1').first()).toBeVisible();
  await box.pressSequentially('nobody');
  await expect(page.getByText('No researchers named “nobody”')).toBeVisible();
  await box.fill('');
  await box.pressSequentially('far');
  await page.getByRole('option', { name: /Elsewhere, NZ · 12 papers/ }).click();
  await expect(page.getByRole('heading', { name: 'Far Away' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear name search' }).click();
  await expect(box).toHaveValue('');
  await expect(page.getByText('Nearby Person 1').first()).toBeVisible();
});

test('changing the location closes a profile opened by name', async ({ page }) => {
  await page.goto('/researchers');
  await page.getByRole('combobox', { name: 'Search researchers by name' }).pressSequentially('far');
  await page.getByRole('option', { name: /Elsewhere/ }).click();
  await expect(page.getByRole('heading', { name: 'Far Away' })).toBeVisible();
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Far Away' })).toBeHidden();
  await expect(page.getByRole('combobox', { name: 'Search researchers by name' })).toHaveValue('');
});

test('the Dashboard shows three more researchers at a time', async ({ page }) => {
  await page.goto('/dashboard');
  const rows = page.locator('section[aria-labelledby="nearby-title"] li');
  await expect(rows).toHaveCount(5);
  await page.getByRole('button', { name: 'Show 3 more' }).click();
  await expect(rows).toHaveCount(8);
  await page.getByRole('button', { name: 'Show 2 more' }).click();
  await expect(rows).toHaveCount(10);
});
