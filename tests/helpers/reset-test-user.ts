import type { Page } from '@playwright/test';

export async function resetTestUser(page: Page) {
  if (process.env.TEST_USER_IS_DISPOSABLE !== '1') {
    throw new Error('Refusing to reset test data unless TEST_USER_IS_DISPOSABLE=1.');
  }
  const { supabaseUrl, userId, headers } = await getTestSession(page);
  for (const table of ['saved_researchers', 'saved_papers', 'recent_searches'] as const) {
    const response = await fetch(`${supabaseUrl}/rest/v1/${table}?user_id=eq.${encodeURIComponent(userId)}`, { method: 'DELETE', headers });
    if (!response.ok) throw new Error(`Unable to reset ${table}: ${response.status}`);
  }
  const response = await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({
    location_geohash: null,
    location_label: null,
    location_consent_at: null,
    }),
  });
  if (!response.ok) throw new Error(`Unable to reset profile location: ${response.status}`);
}

export async function seedTestLocation(page: Page) {
  const { supabaseUrl, userId, headers } = await getTestSession(page);
  const response = await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({
      location_geohash: 'dj2d4',
      location_label: 'Miami, FL',
      location_consent_at: new Date().toISOString(),
    }),
  });
  if (!response.ok) throw new Error(`Unable to seed profile location: ${response.status}`);
}

async function getTestSession(page: Page) {
  const state = await page.context().storageState();
  const authCookie = state.cookies.find((cookie) => cookie.name.endsWith('-auth-token'));
  if (!authCookie) throw new Error('The disposable test user must be signed in before reset.');
  const encoded = authCookie.value.startsWith('base64-') ? authCookie.value.slice(7) : authCookie.value;
  const session = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')) as { access_token?: string; user?: { id?: string } };
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!session.access_token || !session.user?.id || !supabaseUrl || !supabaseKey) {
    throw new Error('The disposable test user session or Supabase configuration is incomplete.');
  }
  return {
    supabaseUrl,
    userId: session.user.id,
    headers: { apikey: supabaseKey, Authorization: `Bearer ${session.access_token}` },
  };
}

