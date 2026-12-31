// Search suggestions on Papers: at most two, after a pause in typing, never a search of their own.
// The paper APIs are faked, so no account or OpenAlex key is needed.
import { test, expect } from '@playwright/test';
import { toCompletion, toSuggestions } from '../src/lib/papers/suggest';

test.use({ storageState: { cookies: [], origins: [] } });

const found = [{ id: 'W1', title: 'Black holes and entropy', authors: 'A. Author' }, { id: 'W2', title: 'Particle creation', authors: 'B. Author' }];

test('keeps two cited, distinct papers', () => {
  const entry = (n: number, display_name: string, cited_by_count = 5) => ({ id: `https://openalex.org/W${n}`, display_name, hint: 'A. Author', cited_by_count });
  expect(toSuggestions([entry(1, 'Uncited', 0), entry(2, 'Black <i>holes</i>'), entry(3, 'black holes'), entry(4, 'Second'), entry(5, 'Third')]).map((p) => [p.id, p.title]))
    .toEqual([['W2', 'Black holes'], ['W4', 'Second']]);
});

test('finishes the typed words with the shortest keyword that starts with them', () => {
  const words = ['CRISP', 'CRISPR/Cas9', 'CRISPR', 'Crispatus'].map((display_name) => ({ display_name }));
  expect(toCompletion('crisp', words)).toBe('CRISPR');
  expect(toCompletion('how do bees', words)).toBeNull();
});

test.describe('in the search bar', () => {
  let asked: string[];
  let searches: number;

  test.beforeEach(async ({ page }) => {
    asked = [];
    searches = 0;
    await page.addInitScript(() => window.localStorage.setItem('scholarly.preferences.v1', JSON.stringify({
      onboarded: true, activeId: 'physics', interests: [{ id: 'physics', label: 'Physics', field: 'Physics' }],
    })));
    await page.route((url) => url.pathname.startsWith('/api/papers'), (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/papers/suggest') {
        asked.push(url.searchParams.get('q')!);
        return route.fulfill({ json: { completion: 'black holes', results: found } });
      }
      if (url.pathname === '/api/papers') searches += 1;
      return route.fulfill({ json: { results: [], paper: { ...found[1], abstract: '', year: 2020, venue: '', links: {}, citedBy: 0, interestMatch: 0 }, readable: false } });
    });
    await page.goto('/papers');
    await expect(page.getByText('Nothing new for')).toBeVisible();
  });

  test('waits for a pause, then the keyboard can open one', async ({ page }) => {
    const bar = page.getByRole('combobox', { name: 'Search papers' });
    await bar.pressSequentially('bl', { delay: 30 });
    await page.waitForTimeout(500);
    expect(asked).toEqual([]);
    await expect(page.getByRole('listbox')).toBeHidden();
    await bar.pressSequentially('ack hole', { delay: 30 });
    await expect(page.getByRole('listbox').getByText('black hole', { exact: true })).toBeVisible(); // the typed words, before the suggestions
    await expect(page.getByRole('option')).toHaveCount(3);
    expect(asked).toEqual(['black hole']);
    await expect(page.getByRole('option').first()).toHaveText('black holes');
    for (let n = 0; n < 3; n += 1) await bar.press('ArrowDown');
    await expect(page.getByRole('option').nth(2)).toHaveAttribute('aria-selected', 'true');
    await bar.press('Enter');
    await expect(page).toHaveURL(/\/papers\?id=W2/);
    expect(searches).toBe(0);
    await page.goBack();
    await expect(bar).toHaveValue('black hole');
    await expect(page.getByRole('listbox')).toBeHidden();
  });

  test('Escape closes the list and keeps the text; Enter still searches', async ({ page }) => {
    const bar = page.getByRole('combobox', { name: 'Search papers' });
    await bar.fill('black hole');
    await expect(page.getByRole('option')).toHaveCount(3);
    await bar.press('Escape');
    await expect(page.getByRole('listbox')).toBeHidden();
    await expect(bar).toHaveValue('black hole');
    await bar.press('Enter');
    await expect(page).toHaveURL(/\/papers\?q=black/);
    await expect.poll(() => searches).toBeGreaterThan(0);
    await expect(page.getByRole('listbox')).toBeHidden();
  });

  test('a click opens one, and a failed lookup leaves only the typed words', async ({ page }) => {
    const bar = page.getByRole('combobox', { name: 'Search papers' });
    await bar.fill('black hole');
    await page.getByRole('option').nth(1).click();
    await expect(page).toHaveURL(/\/papers\?id=W1/);
    await page.goBack();
    await page.route((url) => url.pathname === '/api/papers/suggest', (route) => route.fulfill({ status: 503, json: { error: 'busy' } }));
    await bar.fill('black holes');
    await page.waitForResponse((response) => response.url().includes('/suggest'));
    await expect(page.getByRole('option')).toHaveCount(1); // only the typed words
    // The line with the typed words stays, and clicking it searches them.
    await page.getByRole('listbox').getByText('black holes', { exact: true }).click();
    await expect(page).toHaveURL(/\/papers\?q=black/);
    await expect(page.getByRole('listbox')).toBeHidden();
  });

  test('a new search never shows the last one’s papers while its own are loading', async ({ page }) => {
    const bar = page.getByRole('combobox', { name: 'Search papers' });
    await bar.fill('black hole');
    await expect(page.getByRole('option')).toHaveCount(3);
    await bar.fill('');
    await page.route((url) => url.pathname === '/api/papers/suggest', () => {}); // never answers
    await bar.fill('crab nebula');
    await expect(page.getByRole('option')).toHaveCount(1);
  });

  test('the completed line runs that search', async ({ page }) => {
    const bar = page.getByRole('combobox', { name: 'Search papers' });
    await bar.fill('black hol');
    await expect(page.getByRole('option').first()).toHaveText('black holes');
    await page.getByRole('option').first().click();
    await expect(page).toHaveURL(/\/papers\?q=black%20holes/);
    await expect(bar).toHaveValue('black holes');
    await expect(page.getByRole('listbox')).toBeHidden();
  });
});
