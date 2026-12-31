import { defineConfig, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

for (const envPath of ['.env.local', '.env.test.local']) {
  try {
    for (const line of readFileSync(resolve(process.cwd(), envPath), 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (match && !process.env[match[1]]) {
        process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
      }
    }
  } catch {
    // The setup test reports missing credentials without exposing values.
  }
}

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  reporter: 'line',
  use: {
    baseURL: 'http://localhost:3000',
    ...devices['Desktop Chrome'],
    storageState: '.auth/user.json',
    trace: 'retain-on-failure',
  },
  // UNIT_ONLY=1 runs just the pure-logic specs without needing the dev server or Supabase credentials.
  webServer: process.env.UNIT_ONLY ? undefined : {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'unit',
      testMatch: /(age|ai|arxiv-id|places|projects|reader|progress|preferences|profile|researchers|accountSync|semantic|public-profile|alerts|backup|reminders)\.spec\.ts/,
      use: { storageState: { cookies: [], origins: [] } },
    },
    // Needs the dev server but no test account.
    { name: 'login', testMatch: /(login|ask|papers-suggest|legal|home-story|about|guides|guide-clicks|arxiv-links)\.spec\.ts/, use: { storageState: { cookies: [], origins: [] } } },
    // Also faked: first-login onboarding.
    { name: 'onboarding', testMatch: /(onboarding|account-sync|papers-grid|name-search|age-gate|highlights|change-password)\.spec\.ts/, use: { storageState: { cookies: [], origins: [] } } },
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
      use: { ...devices['Desktop Chrome'], storageState: { cookies: [], origins: [] } },
    },
    {
      name: 'csp',
      dependencies: ['setup'],
      testMatch: /csp\.spec\.ts/,
    },
    {
      name: 'env',
      dependencies: ['setup'],
      testMatch: /env\.spec\.ts/,
    },
    // Keep last: its burst requests trip the per-user rate limit, so it must run after the other projects.
    {
      name: 'security',
      dependencies: ['setup'],
      testMatch: /security\.spec\.ts/,
    },
  ],
});
