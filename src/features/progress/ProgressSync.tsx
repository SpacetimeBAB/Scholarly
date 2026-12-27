'use client';

// ProgressSync: follows who is signed in, and keeps their progress the same on all their devices.
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { getOwner, getProgress, keepEntries, recordProgress, setProgressOwner, subscribeProgress } from '../../storage/progress';
import { ageConfirmed } from '../account/age';
import { createSync } from './sync';

export default function ProgressSync() {
  // Emailed-link pages read their address first; starting the sign-in client there could disturb that.
  const paused = usePathname().startsWith('/auth/');

  useEffect(() => {
    if (paused) return;
    const supabase = getSupabaseClient();
    const sync = createSync(supabase, { getOwner, getProgress, keepEntries });
    const stop = subscribeProgress(() => void sync.push()); // sends each new action to the account
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session && ageConfirmed(session.user) ? session.user.id : null; // nothing is kept before the age check
      if (id === getOwner()) return;
      // Waits a tick: Supabase calls made inside this callback would hang.
      window.setTimeout(() => {
        setProgressOwner(id);
        if (!id) return;
        recordProgress('account', 'signed-in');
        void sync.pull();
      }, 0);
    });
    return () => { stop(); data.subscription.unsubscribe(); };
  }, [paused]);

  return null;
}
