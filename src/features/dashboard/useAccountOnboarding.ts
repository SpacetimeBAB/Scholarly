'use client';

// Remembers on the account (profiles.has_completed_onboarding) whether this student was already asked for research areas.
import { useCallback, useEffect, useState } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';

// userId is null when signed out, or when the account can't be read (then only this device's memory counts).
export type AccountOnboarding = { userId: string | null; asked: boolean };

export function useAccountOnboarding() {
  const [account, setAccount] = useState<AccountOnboarding | null>(null); // null while checking

  // Looks up who is signed in and whether their account was already asked.
  useEffect(() => {
    let current = true;
    void (async () => {
      let found: AccountOnboarding = { userId: null, asked: false };
      try {
        const supabase = getSupabaseClient();
        const userId = (await supabase.auth.getSession()).data.session?.user.id;
        if (userId) {
          const { data, error } = await supabase.from('profiles').select('has_completed_onboarding').eq('id', userId).maybeSingle();
          if (!error) found = { userId, asked: data?.has_completed_onboarding === true };
        }
      } catch {
        // Unreachable account: fall back to this device.
      }
      if (current) setAccount(found);
    })();
    return () => { current = false; };
  }, []);

  // Saves "already asked" to the account, so later logins (on any device) don't ask again.
  const userId = account?.userId ?? null;
  const markAsked = useCallback(() => {
    if (!userId) return;
    setAccount({ userId, asked: true });
    // A failed save only means they may be asked once more on a new device.
    void getSupabaseClient().from('profiles').update({ has_completed_onboarding: true }).eq('id', userId).then(() => {}, () => {});
  }, [userId]);

  return { account, markAsked };
}
