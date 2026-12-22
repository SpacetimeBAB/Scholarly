'use client';

// Finishes an emailed link: reads the sign-in from the part of the address after "#" (the server never sees it),
// saves it in this browser, then moves on. If this browser didn't ask for the link, the student confirms the account first.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '../../../../lib/supabase/client';
import styles from '../../../features/auth/Auth.module.css';
import { askedForLink, emailLinkClient, forgetLinkEmail } from '../../../features/auth/emailLinks';
import LoginScreen from '../../../features/auth/LoginScreen';
import { afterLogin } from '../../../features/auth/next';

type Link = { access_token: string; refresh_token: string; email: string; to: string };

export default function FinishPage() {
  const router = useRouter();
  const started = useRef(false); // the address is only readable once, so never run this twice
  const [ask, setAsk] = useState<Link | null>(null); // set while waiting for the student to confirm
  const [busy, setBusy] = useState(false);

  // Saves the sign-in from the link in this browser.
  async function signIn({ access_token, refresh_token, to }: Link) {
    setBusy(true);
    try {
      const { error } = await getSupabaseClient().auth.setSession({ access_token, refresh_token });
      if (!error) { forgetLinkEmail(); router.replace(to); return; }
    } catch {
      // Falls through to the message on the login screen.
    }
    router.replace('/login?error=confirmation_failed');
  }

  // Reads the link, asks Supabase whose it is, then signs in or asks first.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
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
    void (async () => {
      const email = await emailLinkClient().getUser(access_token).then(({ data }) => data.user?.email).catch(() => undefined);
      if (!email) { router.replace('/login?error=confirmation_failed'); return; }
      const found = { access_token, refresh_token, email, to: reset ? '/login/new-password' : afterLogin(new URLSearchParams(window.location.search).get('next')) };
      if (askedForLink(email)) await signIn(found);
      else setAsk(found);
    })();
  });

  if (!ask) return <main><p role="status" style={{ padding: '120px 20px', textAlign: 'center', color: 'var(--ink-soft)' }}>Signing you in…</p></main>;

  return (
    <LoginScreen>
      <section className={styles.card} aria-labelledby="confirm-title">
        <h1 id="confirm-title" className={styles.title}>Is this you?</h1>
        <p className={styles.sent}>This link signs you in as <strong>{ask.email}</strong>. Only continue if that’s your email.</p>
        <button type="button" className={styles.primary} disabled={busy} onClick={() => void signIn(ask)}>Continue</button>
        <button type="button" className={styles.quiet} disabled={busy} onClick={() => router.replace('/login?mode=login')}>That’s not me</button>
      </section>
    </LoginScreen>
  );
}
