// Guides: public with no account, the short answer and sources are there, the way into Scholarly works, nothing scrolls sideways, and search engines are told the author.
import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const PATH = '/guides/how-to-email-a-professor';

test('the email guide reads without an account and links onward', async ({ page }) => {
  await page.goto(PATH);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('How to email a professor');
  await expect(page.getByRole('heading', { name: 'Abstract' })).toBeVisible();
  for (const h of ['What I got wrong', 'What to do, step by step', 'Staying safe', 'What actually happened', 'References']) await expect(page.getByRole('heading', { name: h })).toBeAttached();
  await expect(page.getByRole('link', { name: 'Find a researcher near you' }).first()).toHaveAttribute('href', '/researchers');
  // Sources open in a new tab and never hand over the opener
  const source = page.getByRole('link', { name: /pcur.princeton.edu/ });
  await expect(source).toHaveAttribute('target', '_blank');
  await expect(source).toHaveAttribute('rel', 'noopener noreferrer');
  // The hairlines that arrive together are ruled one after another (the delay the script sets reaches the line)
  await page.locator('section[data-rule]').first().evaluate((el) => (el as HTMLElement).style.setProperty('--delay', '80ms'));
  expect(await page.locator('section[data-rule]').first().evaluate((el) => getComputedStyle(el, '::before').transitionDelay)).toBe('0.08s');
  // No drafting leftovers on the public page
  await expect(page.locator('main')).not.toContainText('⟦');
});

test('passages not yet scrolled to are still there on paper and with motion off', async ({ page }) => {
  await page.goto(PATH);
  const waiting = page.locator('article [data-arrive][data-waiting]').last();
  await expect(waiting).toHaveCSS('opacity', '0');
  await page.emulateMedia({ media: 'print' });
  await expect(waiting).toHaveCSS('opacity', '1');
  await page.emulateMedia({ media: 'screen', reducedMotion: 'reduce' });
  await expect(waiting).toHaveCSS('opacity', '1');
});

test('search engines get the author and dates, and the guide is in the sitemap', async ({ page, request }) => {
  await page.goto(PATH);
  const json = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
  expect(json['@type']).toBe('Article');
  expect(json.author.name).toContain('Branger');
  expect(json.datePublished).toBe('2026-12-30');
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('/guides/how-to-email-a-professor');
});

for (const size of [{ width: 390, height: 844 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }]) {
  test(`no sideways scroll at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    for (const path of ['/guides', PATH, '/guides/how-to-read-a-research-paper']) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  });
}

test('the paper-reading guide reads without an account, cites its source and leads to Papers', async ({ page }) => {
  await page.goto('/guides/how-to-read-a-research-paper');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('How to read a research paper');
  await expect(page.locator('main')).toContainText('just make sure you have the ideas');
  for (const h of ['What I got wrong', 'What I do now', 'When it clicked', 'Using AI', 'How much is enough', 'References']) await expect(page.getByRole('heading', { name: h })).toBeAttached();
  await expect(page.getByRole('link', { name: 'Find a first paper' }).first()).toHaveAttribute('href', '/papers');
  const source = page.getByRole('link', { name: /pmc.ncbi.nlm.nih.gov/ });
  await expect(source).toHaveAttribute('target', '_blank');
  await expect(source).toHaveAttribute('rel', 'noopener noreferrer');
  // No drafting leftovers on the public page
  await expect(page.locator('main')).not.toContainText('GAP');
  expect(await (await page.request.get('/sitemap.xml')).text()).toContain('/guides/how-to-read-a-research-paper');
});

test('the guides list and the footer link', async ({ page }) => {
  await page.goto('/guides');
  await expect(page.getByRole('link', { name: /How to email a professor/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /How to read a research paper/ })).toBeVisible();
  await page.goto('/about');
  await expect(page.getByRole('link', { name: 'Guides', exact: true })).toHaveAttribute('href', '/guides');
});
