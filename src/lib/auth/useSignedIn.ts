'use client';

import { useEffect, useState } from 'react';
import { withAccountClient } from './withAccountClient';

// Tells a component whether someone is signed in (null until the browser has checked).
export function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => withAccountClient((supabase) => {
    void supabase.auth.getUser().then(({ data: { user } }) => setSignedIn(Boolean(user)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session?.user)));
    return () => data.subscription.unsubscribe();
  }, () => setSignedIn(false)), []);
  return signedIn;
}
