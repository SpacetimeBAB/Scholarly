// About: the opening fills the screen, the story reads in order, the links are right, and nothing scrolls sideways at phone, tablet and desktop widths.
import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

const SIZES = [{ width: 390, height: 844 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }, { width: 844, height: 390 }];

for (const size of SIZES) {
  test(`opening fills the screen without sideways scroll at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/about');
    const open = page.getByRole('region', { name: 'Founder' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Jeremías Branger');
    expect((await open.boundingBox())!.height).toBeGreaterThanOrEqual(size.height - 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('the story, the pictures and the links are there', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByText('There had to be a better way.')).toBeAttached();
  await expect(page.getByText('This is not what I wanted.')).toBeAttached();
  await expect(page.getByRole('heading', { name: 'So what did I do?' })).toBeAttached();
  await expect(page.getByText('No sign-in needed to explore')).toBeAttached();
  await expect(page.getByText('Real sent emails')).toBeAttached();
  const coffee = page.getByRole('link', { name: 'Buy me a coffee' });
  await expect(coffee).toHaveAttribute('href', 'https://buymeacoffee.com/bescholarly');
  await expect(coffee).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.getByRole('link', { name: 'help@bescholarly.org' })).toHaveAttribute('href', 'mailto:help@bescholarly.org');
});

test('the emails picture is whole on the page and opens big on a click', async ({ page }) => {
  await page.goto('/about');
  const picture = page.getByRole('button', { name: /Real sent emails/ });
  await picture.scrollIntoViewIfNeeded();
  const box = (await picture.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width); // nothing to scroll sideways to see it
  await picture.click();
  const dialog = page.getByRole('dialog', { name: 'Real sent emails' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('the founder photo carries no hidden metadata', async ({ request }) => {
  for (const file of ['founder', 'sent-emails']) {
    const bytes = await (await request.get(`/images/about/${file}.jpg`)).body();
    expect(bytes.includes(Buffer.from('Exif'))).toBe(false); // no EXIF block (location, camera, time)
  }
});

test('with reduced motion nothing is held back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about');
  expect(await page.locator('[data-waiting]').count()).toBe(0);
});
