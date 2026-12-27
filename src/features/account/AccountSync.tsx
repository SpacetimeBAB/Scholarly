'use client';

// AccountSync: watches who is signed in and what they change, and saves it to their account. Shows nothing.
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { subscribePreferences } from '../../storage/preferences';
import { subscribeProfile } from '../../storage/profile';
import type { SaveKind } from '../../storage/accountSync';
import { ageConfirmed } from './age';
import { changed, switchAccount, sync, syncAll } from './engine';
import { setSync, signedOutState } from './syncStore';

// How long typing has to stop before saving to the account. Email drafts, areas and the note wait longer.
const PAUSE: Record<SaveKind, number> = { research: 3000, paper: 1500 };

export default function AccountSync() {
  // Emailed-link pages read their address first; starting the sign-in client there could disturb that.
  const paused = usePathname().startsWith('/auth/');

  useEffect(() => {
    if (paused) return;
    const timers: Partial<Record<SaveKind, number>> = {};
    const later = (kind: SaveKind) => () => {
      if (!changed(kind)) return;
      window.clearTimeout(timers[kind]);
      timers[kind] = window.setTimeout(() => { delete timers[kind]; void sync(kind); }, PAUSE[kind]);
    };
    // Looks again when the student comes back or reconnects, to pick up changes from other devices.
    const refresh = () => { if (document.visibilityState === 'visible') void syncAll(); };
    // Leaving or hiding the page saves what is still waiting for its pause.
    const flush = () => {
      for (const kind of Object.keys(timers) as SaveKind[]) {
        window.clearTimeout(timers[kind]);
        delete timers[kind];
        void sync(kind);
      }
    };
    const visibility = () => (document.visibilityState === 'visible' ? refresh() : flush());

    let stopAuth = () => {};
    try {
      const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => {
        // Deferred: Supabase can't be called from inside this callback.
        // An account that hasn't passed the age check saves nothing yet, so it counts as signed out.
        window.setTimeout(() => void switchAccount(session && ageConfirmed(session.user) ? session.user.id : null), 0);
      });
      stopAuth = () => data.subscription.unsubscribe();
    } catch {
      setSync(signedOutState(null)); // no Supabase set up: everything stays on this device
    }
    const stopPreferences = subscribePreferences(later('research'));
    const stopProfile = subscribeProfile(later('paper'));
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', flush);
    return () => {
      stopAuth();
      stopPreferences();
      stopProfile();
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', flush);
      Object.values(timers).forEach((timer) => window.clearTimeout(timer));
    };
  }, [paused]);
  return null;
}
