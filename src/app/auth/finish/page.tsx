'use client';

// Finishes an emailed link: reads the sign-in from the part of the address after "#" (the server never sees it),
// saves it in this browser, then moves on.
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getSupabaseClient } from '../../../../lib/supabase/client';

export default function FinishPage() {
  const router = useRouter();

  useEffect(() => {
    const link = new URLSearchParams(window.location.hash.slice(1));
    const access_token = link.get('access_token');
    const refresh_token = link.get('refresh_token');
    const reset = link.get('type') === 'recovery' || new URLSearchParams(window.location.search).get('next') === '/login/new-password';
    if (!access_token || !refresh_token) {
      router.replace('/login?error=invalid_confirmation');
      return;
    }
    // Removes the tokens from the address bar and history straight away.
    window.history.replaceState(null, '', window.location.pathname);
    void getSupabaseClient().auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      router.replace(error ? '/login?error=confirmation_failed' : reset ? '/login/new-password' : '/dashboard');
    });
  }, [router]);

  return <main><p role="status" style={{ padding: '120px 20px', textAlign: 'center', color: 'var(--ink-soft)' }}>Signing you in…</p></main>;
}
