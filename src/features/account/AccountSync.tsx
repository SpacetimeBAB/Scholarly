'use client';

// AccountSync: watches who is signed in and what they change, and saves it to their account. Shows nothing.
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { subscribePreferences } from '../../storage/preferences';
import { subscribeProfile } from '../../storage/profile';
import type { SaveKind } from '../../storage/accountSync';
import { changed, switchAccount, sync, syncAll } from './engine';
import { setSync, signedOutState } from './syncStore';

const PAUSE = 1500; // waits for typing to stop

export default function AccountSync() {
  // Emailed-link pages read their address first; starting the sign-in client there could disturb that.
  const paused = usePathname().startsWith('/auth/');

  useEffect(() => {
    if (paused) return;
    const timers: Partial<Record<SaveKind, number>> = {};
    const later = (kind: SaveKind) => () => {
      if (!changed(kind)) return;
      window.clearTimeout(timers[kind]);
      timers[kind] = window.setTimeout(() => void sync(kind), PAUSE);
    };
    // Looks again when the student comes back or reconnects, to pick up changes from other devices.
    const refresh = () => { if (document.visibilityState === 'visible') void syncAll(); };

    let stopAuth = () => {};
    try {
      const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => {
        // Deferred: Supabase can't be called from inside this callback.
        window.setTimeout(() => void switchAccount(session?.user.id ?? null), 0);
      });
      stopAuth = () => data.subscription.unsubscribe();
    } catch {
      setSync(signedOutState(null)); // no Supabase set up: everything stays on this device
    }
    const stopPreferences = subscribePreferences(later('research'));
    const stopProfile = subscribeProfile(later('paper'));
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      stopAuth();
      stopPreferences();
      stopProfile();
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
      Object.values(timers).forEach((timer) => window.clearTimeout(timer));
    };
  }, [paused]);
  return null;
}
