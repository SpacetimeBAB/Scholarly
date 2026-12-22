// The Dashboard's question box, signed out. The search endpoint is faked in the browser.
import { test, expect, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const paper = (n: number) => ({ id: `W${n}`, title: `Paper ${n}`, year: 2020, authors: 'A. Writer', abstract: 'About it.', links: { arxiv: `https://arxiv.org/abs/${n}` }, citedBy: 1, interestMatch: 0 });

const open = async (page: Page) => {
  await page.addInitScript(() => window.localStorage.setItem('scholarly.preferences.v1', JSON.stringify({ onboarded: true, interests: [{ id: 'physics', field: 'Physics', subfield: null, label: 'Physics' }], activeId: 'physics' })));
  await page.route((url) => url.pathname === '/api/papers/foundational', (route) => route.fulfill({ json: { results: [] } }));
  await page.goto('/dashboard');
};

test('a question is sent on submit and shows papers, five at a time', async ({ page }) => {
  const asked: unknown[] = [];
  await page.route((url) => url.pathname === '/api/ask', (route) => { asked.push(route.request().postDataJSON()); return route.fulfill({ json: { results: [1, 2, 3, 4, 5, 6, 7].map(paper) } }); });
  await open(page);
  const box = page.getByRole('textbox', { name: 'Anything on your mind?' });
  await box.fill('why do galaxies spin so fast?');
  expect(asked).toEqual([]);
  await box.press('Enter');
  await expect(page.getByText('Paper 5', { exact: true })).toBeVisible();
  await expect(page.getByText('Paper 6', { exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Show 2 more' }).click();
  await expect(page.getByRole('link', { name: 'Read on arXiv: Paper 7' })).toHaveAttribute('rel', 'noopener noreferrer');
  expect(asked).toEqual([{ question: 'why do galaxies spin so fast?' }]);
});

test('a failed search says why', async ({ page }) => {
  await page.route((url) => url.pathname === '/api/ask', (route) => route.fulfill({ status: 503, json: { error: "Today's free paper searches are used up. They reset at midnight UTC." } }));
  await open(page);
  await page.getByRole('textbox', { name: 'Anything on your mind?' }).fill('black holes');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('searches are used up')).toBeVisible();
});
