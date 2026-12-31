// The Dashboard's question box, signed out. The search endpoint is faked in the browser.
import { test, expect, type Page } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const paper = (n: number) => ({ id: `W${n}`, title: `Paper ${n}`, year: 2020, authors: 'A. Writer', abstract: 'About it.', links: { arxiv: `https://arxiv.org/abs/${n}` }, citedBy: 1, interestMatch: 0 });

// Areas already picked, so the first-visit question doesn't cover the page
const onboard = (page: Page) => page.addInitScript(() => window.localStorage.setItem('scholarly.preferences.v1', JSON.stringify({ onboarded: true, interests: [{ id: 'physics', field: 'Physics', subfield: null, label: 'Physics' }], activeId: 'physics' })));

const open = async (page: Page) => {
  await onboard(page);
  await page.route((url) => url.pathname === '/api/papers/recommended', (route) => route.fulfill({ json: { results: [] } }));
  await page.goto('/dashboard');
};

test('a question is sent on submit and shows papers, three at a time', async ({ page }) => {
  const asked: unknown[] = [];
  await page.route((url) => url.pathname === '/api/ask', (route) => { asked.push(route.request().postDataJSON()); return route.fulfill({ json: { results: [1, 2, 3, 4, 5, 6, 7].map(paper) } }); });
  await open(page);
  const box = page.getByRole('textbox', { name: 'Anything on your mind?' });
  await box.fill('why do galaxies spin so fast?');
  expect(asked).toEqual([]);
  await box.press('Enter');
  await expect(page.getByText('Paper 3', { exact: true })).toBeVisible();
  await expect(page.getByText('Paper 4', { exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('Paper 6', { exact: true })).toBeVisible();
  await expect(page.getByText('matched by the words')).toBeHidden();
  // The paper opens inside the site, and coming back keeps the results without searching again
  await page.route((url) => url.pathname === '/api/papers/W2', (route) => route.fulfill({ json: { paper: paper(2), readable: false } }));
  await page.getByRole('link', { name: 'Read Paper 2 in Papers' }).click();
  await expect(page.getByRole('heading', { name: 'Paper 2' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Abstract' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Open (the original|on publisher site)/ })).toHaveAttribute('rel', 'noopener noreferrer');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByText('Paper 6', { exact: true })).toBeVisible();
  expect(asked).toEqual([{ question: 'why do galaxies spin so fast?' }]);
});

test('a busy search waits for the student to choose', async ({ page }) => {
  const asked: { mode?: string }[] = [];
  await page.route((url) => url.pathname === '/api/ask', (route) => {
    const body = route.request().postDataJSON() as { mode?: string };
    asked.push(body);
    return body.mode === 'words' ? route.fulfill({ json: { results: [paper(1)], matched: 'words' } }) : route.fulfill({ status: 503, json: { busy: true, retryAfter: 2 } });
  });
  await open(page);
  const box = page.getByRole('textbox', { name: 'Anything on your mind?' });
  await box.fill('black holes');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('Consider trying again in about 2 seconds')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Try again in/ })).toBeDisabled();
  expect(asked).toHaveLength(1); // nothing else runs by itself
  await page.getByRole('button', { name: 'Try again', exact: true }).click(); // opens when the countdown ends
  await expect(page.getByText('Consider trying again')).toBeVisible(); // refused again: same choice
  expect(asked).toHaveLength(2);
  await page.getByRole('button', { name: 'Match words (less accurate)' }).click();
  await expect(page.getByText('matched by the words in your question')).toBeVisible();
  await expect(box).toHaveValue('black holes');
  expect(asked[2].mode).toBe('words');
});

test('a failed search says why', async ({ page }) => {
  await page.route((url) => url.pathname === '/api/ask', (route) => route.fulfill({ status: 503, json: { error: "Today's free paper searches are used up. They reset at midnight UTC." } }));
  await open(page);
  await page.getByRole('textbox', { name: 'Anything on your mind?' }).fill('black holes');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('searches are used up')).toBeVisible();
});

test('a failed retry keeps both choices, even when the server answers with a web page', async ({ page }) => {
  let calls = 0;
  await page.route((url) => url.pathname === '/api/ask', (route) => (++calls === 1
    ? route.fulfill({ status: 503, json: { busy: true, retryAfter: 1 } })
    : route.fulfill({ status: 504, contentType: 'text/html', body: '<h1>Gateway timeout</h1>' })));
  await open(page);
  await page.getByRole('textbox', { name: 'Anything on your mind?' }).fill('black holes');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByText('Could not search papers.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Match words (less accurate)' })).toBeVisible();
});

test('Back on a paper opened directly goes to Papers', async ({ page }) => {
  await onboard(page);
  await page.route((url) => url.pathname === '/api/papers/W2', (route) => route.fulfill({ json: { paper: paper(2), readable: false } }));
  await page.route((url) => url.pathname === '/api/papers/recommended', (route) => route.fulfill({ json: { results: [] } }));
  await page.goto('/papers?id=W2');
  await expect(page.getByRole('heading', { name: 'Paper 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/papers$/);
});

test('a paper opens out of its cover and goes back into it without reloading the shelf', async ({ page }) => {
  await onboard(page);
  let shelves = 0;
  await page.route((url) => url.pathname === '/api/papers/recommended', (route) => { shelves += 1; return route.fulfill({ json: { results: [paper(1), paper(2)] } }); });
  await page.route((url) => url.pathname === '/api/papers/W2', (route) => route.fulfill({ json: { paper: paper(2), readable: false } }));
  await page.goto('/papers');
  const cover = page.getByRole('link', { name: /Paper 2/ });
  await expect(cover).toBeVisible();
  const loaded = shelves;
  await cover.click();
  await expect(page.getByRole('heading', { name: 'Abstract' })).toBeVisible();
  await expect(page).toHaveURL(/\/papers\?id=W2/);
  await expect(cover).toBeHidden();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(cover).toBeVisible();
  await expect(page.locator('[data-sheet]')).toHaveCount(0);
  expect(shelves).toBe(loaded);
  // The browser's own Back button closes it too
  await cover.click();
  await expect(page.getByRole('heading', { name: 'Abstract' })).toBeVisible();
  await page.goBack();
  await expect(cover).toBeVisible();
  await expect(page.locator('[data-sheet]')).toHaveCount(0);
});

// A one-page PDF with a line of real text to highlight
function tinyPdf(line: string) {
  const stream = `BT /F1 24 Tf 72 700 Td (${line}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

test('highlighting in full screen offers the Questions field, and closing the notes keeps them', async ({ page }) => {
  await onboard(page);
  await page.route((url) => url.pathname === '/api/papers/W2', (route) => route.fulfill({ json: { paper: paper(2), readable: true } }));
  await page.route((url) => url.pathname === '/api/papers/W2/pdf', (route) => route.fulfill({ contentType: 'application/pdf', body: tinyPdf('Galaxies rotate quickly') }));
  await page.goto('/papers?id=W2');
  await page.getByRole('button', { name: 'Full screen', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeFocused();
  const line = page.getByText('Galaxies rotate quickly');
  await page.waitForTimeout(800); // the pages are redrawn at their full screen width
  await line.selectText();
  const field = page.getByRole('textbox', { name: 'Your question about the highlighted text' });
  await field.click({ timeout: 5_000 }); // fails if the full screen paper covers it
  // The passage stays marked while typing: the style must use the same name the code gives the highlight
  expect(await page.evaluate(() => CSS.highlights.has('asking') && [...document.styleSheets].some((sheet) => [...sheet.cssRules].some((rule) => rule.cssText.startsWith('::highlight(asking)'))))).toBe(true);
  await field.fill('Why?');
  await field.press('Enter');
  await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeHidden();
  const notes = page.getByRole('complementary', { name: 'Notes and questions' });
  await expect(notes.getByText('Galaxies rotate quickly')).toBeVisible();
  await notes.getByRole('button', { name: 'Hide notes and questions' }).click();
  await expect(notes).toBeHidden();
  await expect(page.getByRole('button', { name: 'Notes & questions' })).toBeFocused();
  await page.getByRole('button', { name: 'Notes & questions' }).click();
  await notes.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(notes.getByText('Galaxies rotate quickly')).toBeVisible();
});

// On touch screens (iPad in either direction) the system's copy menu can drop under a highlight near the top, so "Questions?" moves down past it there
test.describe('touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 1180, height: 820 } }); // iPad landscape: wide, but touch

  test('the Questions field sits just under a low highlight and clear of the system menu under a high one', async ({ page }) => {
    await onboard(page);
    await page.route((url) => url.pathname === '/api/papers/W2', (route) => route.fulfill({ json: { paper: paper(2), readable: true } }));
    await page.route((url) => url.pathname === '/api/papers/W2/pdf', (route) => route.fulfill({ contentType: 'application/pdf', body: tinyPdf('Galaxies rotate quickly') }));
    await page.goto('/papers?id=W2');
    const line = page.getByText('Galaxies rotate quickly');
    await line.waitFor();
    const field = page.getByRole('textbox', { name: 'Your question about the highlighted text' });
    const gapBelow = async () => { const [f, l] = [await field.boundingBox(), await line.boundingBox()]; return f!.y - (l!.y + l!.height); };
    // Near the top of the screen
    await line.scrollIntoViewIfNeeded();
    await page.evaluate(() => { const el = [...document.querySelectorAll('span')].find((s) => s.textContent?.includes('Galaxies rotate quickly')); if (el) window.scrollBy(0, el.getBoundingClientRect().top - 100); });
    await line.selectText();
    await expect(field).toBeVisible();
    expect(await gapBelow()).toBeGreaterThanOrEqual(52); // room for the menu between the line and the field
    // Lower down: right under the line, as before. A shorter screen puts the line in its lower half (always checked, never skipped)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.click(5, 5); // clears the selection
    const top = (await line.boundingBox())!.y;
    await page.setViewportSize({ width: 1180, height: Math.floor(top * 2 - 20) });
    await page.waitForTimeout(500); // the pages are redrawn at the new size
    const lowTop = (await line.boundingBox())!.y;
    expect(lowTop).toBeGreaterThan((await page.evaluate(() => window.innerHeight)) / 2);
    await line.selectText();
    await expect(field).toBeVisible();
    expect(await gapBelow()).toBeLessThan(20);
  });
});
