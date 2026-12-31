import { test, expect } from '@playwright/test';
import { buildCsp } from '../src/lib/security/csp';

test.describe('content security policy', () => {
  test('builds a nonce policy with environment-specific sources', () => {
    const production = buildCsp({
      nonce: 'nonce-value',
      isDev: false,
      supabaseUrl: 'https://project.supabase.co/',
    });
    const scriptSource = production.split('; ').find((directive) => directive.startsWith('script-src')) ?? '';
    expect(scriptSource).toContain("script-src 'self' 'nonce-nonce-value' 'strict-dynamic'");
    expect(scriptSource).not.toContain("'unsafe-inline'");
    expect(scriptSource).not.toContain("'unsafe-eval'");
    expect(production).toContain("connect-src 'self' https://project.supabase.co https://api.maptiler.com");
    expect(production).toContain("object-src 'none'");
    expect(production).toContain("frame-ancestors 'none'");
    expect(production).not.toMatch(/https?:\/\/[^; ]*\*/);

    const development = buildCsp({
      nonce: 'dev-value',
      isDev: true,
      supabaseUrl: 'https://project.supabase.co',
    });
    expect(development).toContain("'unsafe-eval'");
    expect(development).toContain('ws://localhost:*');
  });

  test('uses a fresh nonce on each page response and on generated scripts', async ({ playwright }) => {
    const context = await playwright.request.newContext({ storageState: { cookies: [], origins: [] } });
    const first = await context.get('/');
    const second = await context.get('/');
    const firstCsp = first.headers()['content-security-policy'];
    const secondCsp = second.headers()['content-security-policy'];
    expect(firstCsp).toMatch(/'nonce-[^']+'/);
    expect(secondCsp).toMatch(/'nonce-[^']+'/);
    expect(firstCsp).not.toBe(secondCsp);
    const html = await first.text();
    const nonce = firstCsp.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    for (const script of html.matchAll(/<script\b([^>]*)>/g)) {
      expect(script[1]).toContain(`nonce="${nonce}"`);
    }
    await context.dispose();
  });

  test('keeps authenticated dashboard pages free of CSP violations', async ({ page }) => {
    const consoleErrors: string[] = [];
    await page.addInitScript(() => {
      const windowWithViolations = window as Window & { __cspViolations?: string[] };
      windowWithViolations.__cspViolations = [];
      window.addEventListener('securitypolicyviolation', (event) => {
        windowWithViolations.__cspViolations?.push(event.violatedDirective);
      });
    });
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(error.message));

    // Visits each signed-in app page, looking for blocked scripts and console errors
    for (const path of ['/dashboard', '/researchers', '/researchers?view=saved', '/papers', '/papers?view=saved']) {
      await page.goto(path);
      await expect(page.locator('body')).toBeVisible();
    }

    const violations = await page.evaluate(() => (window as Window & { __cspViolations?: string[] }).__cspViolations ?? []);
    expect(violations).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});

test('Cloudflare Turnstile is allowed only when the check is on', () => {
  const base = { nonce: 'n', isDev: false, supabaseUrl: 'https://project.supabase.co' };
  expect(buildCsp(base)).not.toContain('challenges.cloudflare.com');
  const on = buildCsp({ ...base, turnstile: true });
  expect(on).toMatch(/script-src [^;]*https:\/\/challenges\.cloudflare\.com/);
  expect(on).toMatch(/frame-src [^;]*https:\/\/challenges\.cloudflare\.com/);
});
