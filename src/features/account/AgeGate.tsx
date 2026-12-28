'use client';

// AgeGate: sends a signed-in account that hasn't answered the age question and agreed to the Terms to do so. Shows nothing.
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { signUpDone } from './age';

// Pages that stay readable first: the question itself, emailed links, and the policies.
const OPEN = /^\/(auth\/|login\/age|login\/new-password|privacy|terms)/;

export default function AgeGate() {
  const pathname = usePathname();
  useEffect(() => {
    if (OPEN.test(pathname)) return;
    try {
      const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => {
        // A full page load, so nothing already on screen carries on behind the question.
        if (session && !signUpDone(session.user)) window.location.replace(`/login/age?next=${encodeURIComponent(pathname)}`);
      });
      return () => data.subscription.unsubscribe();
    } catch {
      return; // no Supabase set up: nobody can be signed in
    }
  }, [pathname]);
  return null;
}
