import { defineConfig, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const testEnvPath = resolve(process.cwd(), '.env.test.local');
try {
  for (const line of readFileSync(testEnvPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
} catch {
  // The setup test reports the missing credentials without exposing values.
}

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  reporter: 'line',
  use: {
    baseURL: 'http://localhost:3000',
    ...devices['Desktop Chrome'],
    storageState: '.auth/user.json',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
      use: { ...devices['Desktop Chrome'], storageState: { cookies: [], origins: [] } },
    },
    {
      name: 'smoke',
      dependencies: ['setup'],
      testMatch: /smoke\.spec\.ts/,
    },
    {
      name: 'saved',
      dependencies: ['setup'],
      testMatch: /saved\.spec\.ts/,
    },
    {
      name: 'papers',
      dependencies: ['setup'],
      testMatch: /papers\.spec\.ts/,
    },
    {
      name: 'security',
      dependencies: ['setup'],
      testMatch: /security\.spec\.ts/,
    },
    {
      name: 'openalex-client',
      dependencies: ['setup'],
      testMatch: /openalex-client\.spec\.ts/,
    },
    {
      name: 'location',
      dependencies: ['setup'],
      testMatch: /location\.spec\.ts/,
    },
  ],
});
