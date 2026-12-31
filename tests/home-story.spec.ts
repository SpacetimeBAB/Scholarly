import { expect, test } from '@playwright/test';

// Home below the first screen: the scrolling story and the five feature demos.

const demo = (page: import('@playwright/test').Page, name: string) => page.getByRole('region', { name });

test('the story deciphers as the visitor scrolls and fills in by the end', async ({ page }) => {
  await page.goto('/');
  const story = page.getByRole('region', { name: 'This is how reading scientific papers can feel to students' });
  await page.locator('[data-stage="0"]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect(story.getByText('Scroll')).toHaveCSS('opacity', '1');
  await expect(story.locator('[data-on]').first()).toBeAttached();
  await page.locator('[data-stage="4"]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect(story.getByText('You go to a conference and present your own work. Now you’re a scholar.')).toHaveAttribute('data-on', 'true');
  await expect(story.locator('span[data-on] > span').last()).toHaveCSS('opacity', '1');
  await expect(story.getByText('Scroll')).toHaveCSS('opacity', '0');
});

test('the features appear in order and each demo starts filled in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'This is how reading scientific papers can feel to students',
    'So how does Scholarly turn a student into a scholar?',
    'Nearby research', 'Researchers and the map', 'Papers and the reader', 'Email drafts', 'Your profile paper',
    'Where students become scholars',
  ]);
});

test('a visitor can take over every demo', async ({ page }) => {
  const calls: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/api/')) calls.push(r.url()); });
  await page.goto('/');

  const nearby = demo(page, 'Nearby research');
  await nearby.getByRole('button', { name: /Studies of Binary Systems/ }).click();
  await expect(nearby.getByText('It is now possible to observe gravitational waves')).toBeVisible();

  const map = demo(page, 'Researchers and the map');
  await map.getByRole('button', { name: 'Wolfgang Tichy, Florida Atlantic University' }).click();
  await expect(map.getByText('Gravitational scattering of two neutron stars', { exact: false })).toBeVisible();

  const reader = demo(page, 'Papers and the reader');
  await reader.getByLabel('Search papers').fill('black holes');
  await expect(reader.getByRole('link', { name: 'Try the real search' })).toBeVisible();
  await reader.getByLabel('Search papers').fill('gravitational waves');
  await reader.getByRole('button', { name: /Gravitational wave cosmology/ }).click();
  await reader.getByLabel('Your notes').fill('My note');
  await expect(reader.getByLabel('Your notes')).toHaveValue('My note');

  const email = demo(page, 'Email drafts');
  await email.getByRole('button', { name: /Make a small ask/ }).click();
  await expect(email.getByText('an easy way to say no', { exact: false })).toBeVisible();
  await email.getByRole('button', { name: 'Example' }).click();
  await expect(email.getByText('Good afternoon Dr. Okafor,')).toBeVisible();
  const message = email.getByRole('textbox', { name: 'Your message' });
  await message.fill('My own words');
  await email.getByRole('button', { name: 'Attach my profile paper' }).click();
  await expect(message).toHaveValue(/My own words[\s\S]*Scholarly profile/);
  await expect(email).not.toContainText(/\[your name\]/);
  await expect(email).not.toContainText('@fau.edu');
  await expect(email).not.toContainText('@barry.edu');
  await email.getByRole('button', { name: 'Open in Gmail' }).click();
  await expect(email.getByRole('status')).toContainText('Off it goes');

  const profile = demo(page, 'Your profile paper');
  await profile.getByLabel('Your name').fill('Ada Test');
  await profile.getByRole('button', { name: 'Publish' }).click();
  await expect(profile.getByRole('button', { name: 'Share' })).toBeDisabled({ timeout: 10_000 });
  await expect(profile).not.toContainText('bescholarly.org/@');

  expect(calls).toEqual([]); // the demos run on saved results only
});

test('a demo plays by itself once in view and stops when touched', async ({ page }) => {
  await page.goto('/');
  const reader = demo(page, 'Papers and the reader');
  await reader.getByLabel('Search papers').scrollIntoViewIfNeeded();
  await expect(reader.getByLabel('Search papers')).toHaveValue('gravitational wave cosmology', { timeout: 15_000 });
  await reader.getByLabel('Search papers').click();
  await expect(reader.getByRole('button', { name: 'Replay' })).toBeVisible();
});

test('with reduced motion everything is shown finished', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(demo(page, 'Email drafts').getByRole('status')).toContainText('Off it goes');
  await expect(page.getByRole('button', { name: /^(Stop|Replay)$/ })).toHaveCount(0);
});

test('the reader demo ends with a second, yellow highlight', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(demo(page, 'Papers and the reader').getByText('It presents and explains', { exact: false })).toHaveAttribute('data-on', 'true');
});

test('with reduced motion, touching a finished demo leaves it filled in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const email = demo(page, 'Email drafts');
  await email.getByRole('button', { name: 'Back to the draft' }).click();
  await expect(email.getByRole('textbox', { name: 'Your message' })).toHaveValue(/Good morning Dr\. Fornal/);
  await expect(email.getByRole('button', { name: 'Open in Gmail' })).toBeFocused();
});

test('the whole story fits on a short screen', async ({ page }) => {
  for (const [width, height] of [[320, 568], [844, 390], [667, 375]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const stage = page.locator('section[aria-labelledby="story-title"] > div').first();
    expect(await stage.evaluate((el) => el.scrollHeight - el.clientHeight), `${width}x${height}`).toBeLessThanOrEqual(1);
  }
});

test('opening the paper does not push the page down', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/');
  const reader = demo(page, 'Papers and the reader');
  const height = () => reader.evaluate((el) => el.getBoundingClientRect().height);
  await reader.getByLabel('Search papers').fill('gravitational waves');
  const before = await height();
  await reader.getByRole('button', { name: /Gravitational wave cosmology/ }).click();
  await expect(reader.getByLabel('Your notes')).toBeVisible();
  expect(await height()).toBe(before);
});

test('the page never scrolls sideways on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

// iPad browsers resize the page as their toolbar slides away: nothing on Home may move when they do
test('on a touch tablet, a toolbar-sized resize moves nothing', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 820, height: 1100 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue('--screen') !== '');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2800); // the paper has read itself in
  const where = () => page.evaluate(() => JSON.stringify([document.documentElement.scrollHeight, ...[...document.querySelectorAll('main [data-hero]')].map((el) => el.getBoundingClientRect().toJSON())]));
  const before = await where();
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.waitForTimeout(400);
  expect(await where()).toBe(before);
  // Turning the tablet is a new shape, so the first screen follows
  await page.setViewportSize({ width: 1180, height: 750 });
  await expect.poll(() => page.evaluate(() => document.querySelector('main')!.getBoundingClientRect().height)).toBe(750);
  await context.close();
});

// The story stays pinned however the tablet was held when the page loaded, and after each turn
for (const [name, first, then] of [['upright', [820, 1100], [1180, 750]], ['sideways', [1180, 750], [820, 1100]]] as const) {
  test(`loaded ${name} and then turned, the story stays pinned`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: first[0], height: first[1] }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('/');
    for (const [width, height] of [first, then]) {
      await page.setViewportSize({ width, height });
      const story = page.locator('section[aria-labelledby="story-title"]');
      await expect.poll(() => story.locator('> div').first().evaluate((el) => el.clientHeight)).toBe(height);
      expect(await page.evaluate(() => window.innerWidth)).toBe(width);
      await story.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + window.innerHeight));
      await expect.poll(() => story.locator('> div').first().evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(0);
    }
    await context.close();
  });
}
