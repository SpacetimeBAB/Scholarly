// Loads the account (Supabase) library only when someone may be signed in, so signed-out visitors don't download it.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../../lib/supabase/database.types';
import { onClientMade } from '../../../lib/supabase/made';

// The name Supabase gives its sign-in cookie, and the channel it uses to tell other tabs about sign-ins.
function storageKey() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return url ? `sb-${new URL(url).hostname.split('.')[0]}-auth-token` : null;
}

// A sign-in cookie (whole, in parts, or half-way through Google), or a sign-in carried in the address.
function mayBeSignedIn(key: string) {
  return document.cookie.split('; ').some((cookie) => cookie.startsWith(key))
    || /[#&]access_token=/.test(window.location.hash) || /[?&]code=/.test(window.location.search);
}

/**
 * Calls `use` with the account client once there is one, and `signedOut` (a tick later) if there is no sign-in to wait for.
 * A sign-in that happens afterwards, here or in another tab, still reaches `use`. Returns the clean-up.
 */
export function withAccountClient(use: (client: SupabaseClient<Database>) => (() => void) | void, signedOut: () => void): () => void {
  let stopped = false;
  let started = false;
  let cleanUp: (() => void) | void;
  let timer: number | undefined;
  let channel: BroadcastChannel | null = null;
  const key = storageKey();

  const load = () => {
    void import('../../../lib/supabase/client').then(({ getSupabaseClient }) => {
      if (stopped) return;
      try { getSupabaseClient(); } catch { signedOut(); } // no Supabase set up: nobody can be signed in
    }, () => {}); // the download failed (offline, say): tried again when the student comes back
  };
  const look = () => { if (key && document.visibilityState === 'visible' && mayBeSignedIn(key)) load(); };
  const stopWatching = () => {
    document.removeEventListener('visibilitychange', look);
    channel?.close();
    channel = null;
  };

  // Watches first, so a client made by the page itself is picked up too.
  document.addEventListener('visibilitychange', look);
  if (key && 'BroadcastChannel' in window) {
    channel = new BroadcastChannel(key);
    channel.onmessage = () => { if (mayBeSignedIn(key)) load(); };
  }
  const stopWaiting = onClientMade((client) => {
    if (stopped || started) return;
    started = true;
    stopWatching();
    cleanUp = use(client);
  });
  // With no sign-in to wait for, say so straight away, even if the page has made the client for its own use.
  if (!key || !mayBeSignedIn(key)) timer = window.setTimeout(signedOut, 0);
  else if (!started) load();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    stopWatching();
    stopWaiting();
    cleanUp?.();
  };
}
