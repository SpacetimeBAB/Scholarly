// Papers shelves: four covers per row at most, and "Show more" adds rows without moving the ones already there.
// The paper APIs are faked, so no account or OpenAlex key is needed.
import { test, expect, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const papers = Array.from({ length: 10 }, (_, n) => ({ id: `W${n + 1}`, title: `Paper number ${n + 1}`, authors: 'A. Author', year: 2020, venue: 'Journal', abstract: 'Words. '.repeat(40) }));

// Where each cover sits.
const covers = (page: Page, shelf: string) => page.getByRole('region', { name: shelf }).getByRole('listitem')
  .evaluateAll((items) => items.map((item) => { const { x, y, width } = item.getBoundingClientRect(); return { x: Math.round(x), y: Math.round(y + window.scrollY), width: Math.round(width) }; }));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('scholarly.preferences.v1', JSON.stringify({
    onboarded: true, activeId: 'physics', interests: [{ id: 'physics', label: 'Physics', field: 'Physics' }],
  })));
  await page.route((url) => url.pathname.startsWith('/api/papers/'), (route) => route.fulfill({ json: { results: papers } }));
});

for (const [width, columns] of [[1920, 4], [1280, 4], [960, 3], [700, 2], [390, 1]]) {
  for (const [view, shelf] of [['recommended', 'Recommended reads'], ['foundational', 'Foundational papers']]) {
    test(`${shelf} keeps its ${columns}-column grid after Show more at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/papers?view=${view}`);
      await expect(page.getByRole('link', { name: /Paper number 4/ })).toBeVisible();
      const before = await covers(page, shelf);
      await page.getByRole('button', { name: 'Show more' }).click();
      await expect(page.getByRole('link', { name: /Paper number 10/ })).toBeVisible();
      const after = await covers(page, shelf);
      expect(after.slice(0, 4)).toEqual(before);
      const lefts = [...new Set(after.map((c) => c.x))];
      expect(lefts).toHaveLength(columns);
      expect(after.map((c) => c.x)).toEqual(after.map((_, n) => after[n % columns].x)); // short last rows start at the left
      expect(new Set(after.map((c) => c.width)).size).toBe(1);
    });
  }
}
