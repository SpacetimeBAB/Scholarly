import { test as setup, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const authFile = '.auth/user.json';

setup('authenticate through the login page', async ({ page }) => {
  const email = process.env.TEST_USER_EMAIL;
  const password = process.env.TEST_USER_PASSWORD;
  if (!email || !password) {
    throw new Error('TEST_USER_EMAIL and TEST_USER_PASSWORD must be set in .env.test.local.');
  }

  await page.goto('/login/email-password');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/dashboard(?:\/)?$/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: /Good to see you/ })).toBeVisible();
  await mkdir('.auth', { recursive: true });
  await page.context().storageState({ path: authFile });
});
