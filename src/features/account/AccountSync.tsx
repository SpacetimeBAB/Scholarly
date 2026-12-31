'use client';

// AccountSync: watches who is signed in and what they change, and saves it to their account. Shows nothing.
import type { SupabaseClient } from '@supabase/supabase-js';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import type { Database } from '../../../lib/supabase/database.types';
import { subscribePreferences } from '../../storage/preferences';
import { subscribeProfile } from '../../storage/profile';
import type { SaveKind } from '../../storage/accountSync';
import { signUpDone } from './age';
import { changed, switchAccount, sync, syncAll } from './engine';
import { withAccountClient } from '../../lib/auth/withAccountClient';

// How long typing has to stop before saving to the account. Email drafts, areas and the note wait longer.
const PAUSE: Record<SaveKind, number> = { research: 3000, paper: 1500 };

// Follows sign-ins and edits, and saves them. Returns the way to stop.
function watch(client: SupabaseClient<Database>) {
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

  const { data } = client.auth.onAuthStateChange((_event, session) => {
    // Deferred: Supabase can't be called from inside this callback.
    // An account that hasn't passed the age check saves nothing yet, so it counts as signed out.
    window.setTimeout(() => void switchAccount(session && signUpDone(session.user) ? session.user.id : null), 0);
  });
  const stopPreferences = subscribePreferences(later('research'));
  const stopProfile = subscribeProfile(later('paper'));
  window.addEventListener('online', refresh);
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', flush);
  return () => {
    data.subscription.unsubscribe();
    stopPreferences();
    stopProfile();
    window.removeEventListener('online', refresh);
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pagehide', flush);
    Object.values(timers).forEach((timer) => window.clearTimeout(timer));
  };
}

export default function AccountSync() {
  // Emailed-link pages read their address first; starting the sign-in client there could disturb that.
  const paused = usePathname().startsWith('/auth/');

  useEffect(() => {
    if (paused) return;
    // Signed out, nothing is loaded: the pages just show this device's copy.
    return withAccountClient(watch, () => void switchAccount(null));
  }, [paused]);
  return null;
}
