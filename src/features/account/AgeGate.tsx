'use client';

// AgeGate: sends a signed-in account that hasn't answered the age question and agreed to the Terms to do so. Shows nothing.
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { withAccountClient } from '../../lib/auth/withAccountClient';
import { signUpDone } from './age';

// Pages that stay readable first: the question itself, emailed links, and the policies.
const OPEN = /^\/(auth\/|login\/age|login\/new-password|privacy|terms)/;

export default function AgeGate() {
  const pathname = usePathname();
  useEffect(() => {
    if (OPEN.test(pathname)) return;
    return withAccountClient((client) => {
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        // A full page load, so nothing already on screen carries on behind the question.
        if (session && !signUpDone(session.user)) window.location.replace(`/login/age?next=${encodeURIComponent(pathname)}`);
      });
      return () => data.subscription.unsubscribe();
    }, () => {}); // signed out: nothing to ask
  }, [pathname]);
  return null;
}
