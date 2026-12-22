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

// Remembers which address this browser asked for an email link for. A link for any other address is confirmed first,
// so someone can't send a student a link that quietly signs them into the sender's account.
const ASKED_KEY = 'scholarly-email-link-for';

export function rememberLinkEmail(email: string) {
  try { window.localStorage.setItem(ASKED_KEY, email.trim().toLowerCase()); } catch { /* storage off: the link just asks first */ }
}

export function askedForLink(email: string): boolean {
  try { return window.localStorage.getItem(ASKED_KEY) === email.toLowerCase(); } catch { return false; }
}

export function forgetLinkEmail() {
  try { window.localStorage.removeItem(ASKED_KEY); } catch { /* nothing to forget */ }
}
