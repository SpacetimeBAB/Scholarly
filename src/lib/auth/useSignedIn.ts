'use client';

import { useEffect, useState } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';

// Tells a component whether someone is signed in (null until the browser has checked).
export function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    const supabase = getSupabaseClient();
    void supabase.auth.getUser().then(({ data: { user } }) => setSignedIn(Boolean(user)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session?.user)));
    return () => data.subscription.unsubscribe();
  }, []);
  return signedIn;
}
