import { createClient } from '@supabase/supabase-js';

// Sends the sign-up and password-reset emails. The "implicit" flow puts the sign-in in the link itself,
// so it works even when the email is opened in a different browser or on another device.
export function emailLinkClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!;
  return createClient(url, key, {
    auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'scholarly-email-links' },
  }).auth;
}
