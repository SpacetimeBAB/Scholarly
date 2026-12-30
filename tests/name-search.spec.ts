import { test, expect } from '@playwright/test';

// The name search, Nearby research and "Show 3 more", with every research answer faked.
const PREFS = { onboarded: true, interests: [{ id: 'x', field: 'Biology', subfield: 'Genetics', label: 'Genetics' }], activeId: 'x', note: '', location: { geohash: '9q9hv', label: 'Palo Alto, CA' }, drafts: {}, terms: [], reads: [], ai: { day: '2026-12-27', used: 0 }, byoKey: null };
const institution = { id: 'I1', name: 'Test University', lat: 37.4, lng: -122.1 };
const nearby = Array.from({ length: 10 }, (_, i) => ({ id: `A${i + 1}`, name: `Nearby Person ${i + 1}`, institution, topics: [], matchScore: 1, matchReasons: [], distanceKm: 5, recentWorks: 2, affiliationLastSeenYear: 2026 }));

const projects = Array.from({ length: 10 }, (_, i) => ({ id: `nsf-${i + 1}`, source: 'NSF', title: `Grant ${i + 1}`, institution: 'Test University', lead: 'Ada Lee', distanceKm: 31 }));

test.beforeEach(async ({ page }) => {
  await page.route('**/api/projects', (route) => route.fulfill({ json: { location: PREFS.location, projects, radiusMiles: 120, closeCount: 2, missing: [] } }));
  await page.route('**/api/projects/*/publications', (route) => route.fulfill({ json: { publications: [{ title: 'Gene paper', year: 2026, venue: 'Cell', workId: 'W7', url: null, free: true }, { title: 'Closed paper', year: 2025, venue: null, workId: null, url: 'https://doi.org/10.1/x', free: false }] } }));
  await page.route('**/api/projects/*', (route) => route.fulfill({ json: { id: 'nsf-1', source: 'NSF', title: 'Grant 1', summary: ['We study genes.'], institution: 'Test University', city: 'Palo Alto', state: 'CA', latitude: 37.4, longitude: -122.1, startYear: 2025, ends: 'May 2027', active: true, url: 'https://www.nsf.gov/awardsearch/showAward?AWD_ID=1', people: [{ name: 'Far Away', lead: true, lookup: true }, { name: 'Bo Diaz', lead: false, lookup: false }, { name: 'Wei Wang', lead: false, lookup: true }] } }));
  // What clicking a name on the project finds, by its place in the list above
  await page.route('**/api/projects/*/people/*', (route) => route.fulfill({ json: route.request().url().endsWith('/0')
    ? { researcherId: 'A99', matches: [] }
    : { researcherId: null, matches: [{ id: 'A99', name: 'Wei Wang', field: 'Genetics', works: 41 }, { id: 'A98', name: 'Wei W. Wang', field: '', works: 1 }] } }));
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

test('the Dashboard shows three more projects at a time', async ({ page }) => {
  await page.goto('/dashboard');
  const rows = page.locator('section[aria-labelledby="nearby-title"] li');
  await expect(rows).toHaveCount(5);
  await page.getByRole('button', { name: 'Show 3 more' }).click();
  await expect(rows).toHaveCount(8);
  await page.getByRole('button', { name: 'Show 2 more' }).click();
  await expect(rows).toHaveCount(10);
});

test('a project opens with its summary, and its people open their profiles', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.getByText('Only 2 within 60 miles, showing projects up to 120 miles away.')).toBeVisible();
  await expect(page.getByText('Test University · Dr. Ada Lee · 19 mi').first()).toBeVisible();
  await page.getByRole('link', { name: 'Grant 1', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Grant 1' })).toBeVisible();
  await expect(page.getByText('We study genes.')).toBeVisible();
  await page.getByRole('button', { name: /Far Away/ }).click();
  await expect(page.getByRole('heading', { name: 'Far Away' })).toBeVisible();
  await page.goBack();
  // Once found, the answer is remembered and the row is a plain link
  await expect(page.getByRole('link', { name: /Far Away.*View profile/ })).toBeVisible();
  await page.getByRole('link', { name: /Bo Diaz/ }).click();
  await expect(page.getByRole('combobox', { name: 'Search researchers by name' })).toHaveValue('Bo Diaz');
  await expect(page.getByRole('option', { name: /Elsewhere/ })).toBeVisible();
});

test('an unsure person lists the possible profiles for the student to choose', async ({ page }) => {
  await page.goto('/projects/nsf-1');
  const row = page.getByRole('button', { name: /Wei Wang/ });
  await expect(row).toContainText('Find profile');
  await row.click();
  await expect(row).toContainText('2 matches');
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('link', { name: /Genetics · 41 papers/ })).toHaveAttribute('href', '/researchers?person=A99&name=Wei+Wang');
  await expect(page.getByRole('link', { name: /Field not listed · 1 paper/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'None of these? Search by name' })).toHaveAttribute('href', '/researchers?name=Wei+Wang');
});

test('outside the US the Dashboard lists researchers instead', async ({ page }) => {
  await page.unroute('**/api/projects');
  await page.route('**/api/projects', (route) => route.fulfill({ json: { location: PREFS.location, outsideUs: true } }));
  await page.goto('/dashboard');
  await expect(page.getByText('Nearby Person 1')).toBeVisible();
});

test('a project lists its publications and shows its university on the map', async ({ page }) => {
  await page.goto('/projects/nsf-1');
  await expect(page.getByRole('link', { name: 'Read Gene paper in Papers' })).toHaveAttribute('href', '/papers?id=W7&q=Gene%20paper');
  await expect(page.getByRole('link', { name: 'Closed paper at the publisher' })).toHaveAttribute('href', 'https://doi.org/10.1/x');
  await page.getByRole('link', { name: 'Show on map →' }).click();
  await expect(page.getByRole('radio', { name: 'Map' })).toBeChecked();
});

test('two preprints fill in when grants are few', async ({ page }) => {
  await page.unroute('**/api/projects');
  await page.route('**/api/projects', (route) => route.fulfill({ json: { location: PREFS.location, projects: projects.slice(0, 2), radiusMiles: 300, closeCount: 2, missing: [], preprints: [{ id: 'W9', title: 'Fresh preprint', author: 'Jane Doe', others: true, institution: 'Test University', date: 'Mar 2026', distanceKm: 16 }] } }));
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'New preprints nearby' })).toBeVisible();
  await expect(page.getByText('Test University · Jane Doe et al. · 10 mi · Mar 2026')).toBeVisible();
});

test('a failed lookup says so and can be tried again', async ({ page }) => {
  let tries = 0;
  await page.route('**/api/projects/*/people/*', (route) => (++tries === 1 ? route.fulfill({ status: 502, json: { error: 'Couldn’t look up this profile.' } }) : route.fallback()));
  await page.goto('/projects/nsf-1');
  const row = page.getByRole('button', { name: /Wei Wang/ });
  await row.click();
  await expect(page.getByText('Couldn’t look up this profile.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Search by name' })).toHaveAttribute('href', '/researchers?name=Wei+Wang');
  await row.click();
  await expect(row).toContainText('2 matches');
});
