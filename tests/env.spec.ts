import { test, expect } from '@playwright/test';
import { getServerEnv } from '../src/lib/env';

test('environment validation names a missing variable', () => {
  const original = process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  expect(() => getServerEnv()).toThrow('NEXT_PUBLIC_SUPABASE_URL');
  if (original !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = original;
});
