// Paper highlights: colouring a selection, keeping it across a reload, then recolouring, asking and removing.
// The paper APIs are faked, so no account or OpenAlex key is needed.
import { test, expect, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const SENTENCE = 'Standard sirens measure how fast the universe expands.';
const paper = { id: 'W1', title: 'A test paper', authors: 'A. Author', year: 2020, venue: 'Journal', abstract: `${SENTENCE} Dark sirens have no light to go with them.`, links: {}, citedBy: 0 };

// How many ranges are painted in each colour
const painted = (page: Page) => page.evaluate(() => Object.fromEntries([...CSS.highlights].filter(([name, h]) => name.startsWith('mark-') && h.size).map(([name, h]) => [name.slice(5), h.size])));

const select = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
});

// Clicks the first highlighted character
const clickMark = async (page: Page, color: string) => {
  const at = await page.evaluate((name) => {
    const box = [...CSS.highlights.get(name)!][0] as Range;
    const { left, top, height } = box.getClientRects()[0];
    return { x: left + 4, y: top + height / 2 };
  }, `mark-${color}`);
  await page.mouse.click(at.x, at.y);
};

async function open(page: Page, pdf?: Buffer) {
  await page.addInitScript(() => {
    if (!window.localStorage.getItem('scholarly.preferences.v1')) window.localStorage.setItem('scholarly.preferences.v1', JSON.stringify({ onboarded: true, activeId: 'physics', interests: [{ id: 'physics', label: 'Physics', field: 'Physics' }] }));
  });
  await page.route((url) => url.pathname === '/api/papers/W1', (route) => route.fulfill({ json: { paper, readable: Boolean(pdf) } }));
  if (pdf) await page.route((url) => url.pathname === '/api/papers/W1/pdf', (route) => route.fulfill({ body: pdf, contentType: 'application/pdf' }));
  await page.goto('/papers?id=W1');
}

test('highlight a passage, keep it, recolour it, ask about it and remove it', async ({ page }) => {
  await open(page);
  await expect(page.getByText(SENTENCE, { exact: false })).toBeVisible();
  await select(page, '[data-abstract]');
  await expect(page.getByPlaceholder('Questions?')).toBeVisible();
  await page.getByRole('button', { name: 'Highlight yellow' }).click();
  await expect(page.getByPlaceholder('Questions?')).toHaveCount(0);
  await expect.poll(() => painted(page)).toEqual({ yellow: 1 });

  await page.reload();
  await expect.poll(() => painted(page)).toEqual({ yellow: 1 });

  await clickMark(page, 'yellow');
  await expect(page.getByRole('button', { name: 'Highlight yellow' })).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(400); // the field must survive the click's own selection change
  await page.getByRole('button', { name: 'Highlight rose' }).click();
  await expect.poll(() => painted(page)).toEqual({ rose: 1 });

  await clickMark(page, 'rose');
  await page.getByPlaceholder('Questions?').fill('What is a siren?');
  await page.getByRole('button', { name: 'Ask', exact: true }).last().click();
  await expect(page.locator('blockquote')).toContainText(SENTENCE);

  await clickMark(page, 'rose');
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect.poll(() => painted(page)).toEqual({});
  await page.reload();
  await expect(page.getByText(SENTENCE, { exact: false })).toBeVisible();
  expect(await painted(page)).toEqual({});
});

test('highlights stay on a PDF page after a reload and a zoom', async ({ page, browser }) => {
  const maker = await browser.newPage();
  await maker.setContent(`<p style="font:20px serif">${SENTENCE}</p><p style="font:20px serif">A second line of the paper.</p>`);
  const pdf = await maker.pdf();
  await maker.close();
  await open(page, pdf);
  await expect(page.locator('.textLayer span').first()).toBeAttached();
  await select(page, '.textLayer span');
  await page.getByRole('button', { name: 'Highlight green' }).click();
  await expect.poll(() => painted(page)).toEqual({ green: 1 });
  await page.reload();
  await expect.poll(() => painted(page)).toEqual({ green: 1 });
  const before = await page.locator('[data-page]').first().boundingBox();
  // Pressed from code: in development, Next's own badge sits over the zoom button
  await page.locator('[aria-label="Zoom in"]').evaluate((button: HTMLElement) => button.click());
  await expect.poll(async () => (await page.locator('[data-page]').first().boundingBox())!.width).toBeGreaterThan(before!.width);
  await expect.poll(() => painted(page)).toEqual({ green: 1 });
  await clickMark(page, 'green');
  await expect(page.getByRole('button', { name: 'Remove', exact: true })).toBeVisible();
});
