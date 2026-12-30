'use client';

// The white card on the globe: Sign up / Log in, password reset, and Google sign-in.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { ageBlock, blockAge, isOldEnough, SORRY } from '../account/age';
import Agree from './Agree';
import Captcha, { turnstileSiteKey, type CaptchaHandle } from './Captcha';
import BirthFields, { type Birth } from './BirthFields';
import { emailLinkClient, rememberLinkEmail } from './emailLinks';
import { authMessage } from './errors';
import ScholarsWord from '../../ui/ScholarsWord';
import Link from 'next/link';
import styles from './Auth.module.css';

export type Mode = 'signup' | 'login' | 'reset';

export default function LoginCard({ initialMode, initialError = '', next = '/dashboard', footer }: { initialMode: Mode; initialError?: string; next?: string; footer?: React.ReactNode }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(''); // "check your email" message once a link is on its way
  const [google, setGoogle] = useState(true); // false once Supabase says Google isn't switched on

  const [born, setBorn] = useState<Birth>({ month: '', year: '' });
  const [agreed, setAgreed] = useState(false);
  const [refused, setRefused] = useState(false); // just answered under 13
  const [captchaToken, setCaptchaToken] = useState<string | null>(null); // from the "are you a person" check, when it is switched on
  const [captchaDown, setCaptchaDown] = useState(false); // the check couldn't start (blocked, or this address isn't on Cloudflare's list): try anyway, Supabase decides
  const captcha = useRef<CaptchaHandle>(null);
  const wasRefused = useSyncExternalStore(() => () => {}, () => ageBlock(document.cookie) !== null, () => false);
  const blocked = mode === 'signup' && (refused || wasRefused); // no new account from this browser for a day

  // Asks Supabase whether Google sign-in is set up, so the button never leads to a dead end.
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    void fetch(`${url}/auth/v1/settings`, { headers: { apikey: key! } })
      .then((response) => (response.ok ? response.json() : null))
      .then((settings) => { if (settings?.external) setGoogle(Boolean(settings.external.google)); })
      .catch(() => {});
  }, []);

  function switchTo(next: Mode) {
    setMode(next);
    setError('');
    setSent('');
    setPassword('');
    setCaptchaToken(null); // the check is drawn again for the new form
  }

  // Sends the form: create an account, sign in, or email a reset link.
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    // Under 13: nothing is sent anywhere.
    if (mode === 'signup' && !isOldEnough(Number(born.month), Number(born.year))) {
      blockAge();
      setRefused(true);
      return;
    }
    if (turnstileSiteKey() && !captchaToken && !captchaDown) { setError('Finish the security check first.'); return; }
    setBusy(true);
    const { auth } = getSupabaseClient();
    const callback = `${window.location.origin}/auth/callback`;
    const back = next === '/dashboard' ? callback : `${callback}?next=${next}`; // where emailed and Google sign-ins land
    try {
      if (mode === 'reset') {
        const { error: failed } = await emailLinkClient().resetPasswordForEmail(email, { redirectTo: `${callback}?next=/login/new-password`, captchaToken: captchaToken ?? undefined });
        if (failed) setError(authMessage(failed));
        else { rememberLinkEmail(email); setSent(`If ${email} has an account, a reset link is on its way.`); }
      } else if (mode === 'signup') {
        const { data, error: failed } = await emailLinkClient().signUp({ email, password, options: { emailRedirectTo: back, captchaToken: captchaToken ?? undefined, data: { age_ok: true, terms_ok: new Date().toISOString() } } });
        if (failed) setError(authMessage(failed));
        else if (data.session) {
          const { error: notSaved } = await auth.setSession(data.session);
          if (notSaved) setError(authMessage(notSaved));
          else { router.replace(next); return; }
        }
        else { rememberLinkEmail(email); setSent(`Check ${email} for a link to finish signing up.`); }
      } else {
        const { error: failed } = await auth.signInWithPassword({ email, password, options: { captchaToken: captchaToken ?? undefined } });
        if (failed) setError(authMessage(failed));
        else { router.replace(next); return; }
      }
    } catch {
      setError(authMessage({}));
    }
    captcha.current?.reset(); // each check works for one try
    setBusy(false);
  }

  // Hands off to Google, which comes back through /auth/callback.
  async function withGoogle() {
    setError('');
    const { error: failed } = await getSupabaseClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback${next === '/dashboard' ? '' : `?next=${next}`}` },
    });
    if (failed) setError(authMessage(failed));
  }

  return (
    <section className={styles.card} aria-labelledby="login-title">
      {/* Sign up / Log in switch with a sliding highlight */}
      <div className={styles.switch} role="group" aria-label="Sign up or log in">
        <span className={styles.mark} data-side={mode === 'signup' ? 'left' : 'right'} aria-hidden="true" />
        <button type="button" aria-pressed={mode === 'signup'} disabled={busy} onClick={() => switchTo('signup')}>Sign up</button>
        <button type="button" aria-pressed={mode !== 'signup'} disabled={busy} onClick={() => switchTo('login')}>Log in</button>
      </div>

      {mode === 'reset'
        ? <h1 id="login-title" className={styles.title}>Reset your password</h1>
        : <h1 id="login-title" className={`${styles.title} ${styles.join}`}>Join a web of <ScholarsWord intro="appear" className={styles.scholars} /></h1>}

      {blocked ? (
        <p className={styles.sent} role="status">{SORRY}</p>
      ) : sent ? (
        <>
          <p className={styles.sent} role="status">{sent}</p>
          <button type="button" className={styles.quiet} onClick={() => switchTo('login')}>Back to log in</button>
        </>
      ) : (
        <>
          <form className={styles.form} onSubmit={submit}>
            <label className={styles.field}>
              Email
              <input type="email" name="email" autoComplete="email" spellCheck={false} required value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            {mode !== 'reset' && (
              <label className={styles.field}>
                Password
                <input type="password" name="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required value={password} onChange={(event) => setPassword(event.target.value)} />
              </label>
            )}
            {mode === 'signup' && <BirthFields value={born} onChange={setBorn} />}
            {mode === 'signup' && <Agree checked={agreed} onChange={setAgreed} />}
            {mode === 'login' && <button type="button" className={`${styles.quiet} ${styles.forgot}`} onClick={() => switchTo('reset')}>Forgot password?</button>}
            {/* Keyed by mode, so each form gets its own check */}
            <Captcha key={mode} ref={captcha} onToken={setCaptchaToken} onProblem={() => setCaptchaDown(true)} />
            <p className={styles.error} role="alert">{error}</p>
            <button type="submit" className={styles.primary} disabled={busy}>
              {mode === 'signup' ? 'Sign up' : mode === 'login' ? 'Log in' : 'Send reset link'}
            </button>
          </form>
          {mode === 'reset' ? (
            <button type="button" className={styles.quiet} onClick={() => switchTo('login')}>Back to log in</button>
          ) : (
            <>
              <button type="button" className={styles.google} onClick={() => void withGoogle()} disabled={!google}>Continue with Google</button>
              {!google && <p className={styles.note}>Google sign-in isn’t set up yet.</p>}
              {/* Signing up has these in the "I agree" box; logging in just links them */}
              {mode === 'login' && <p className={styles.agree}><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy Policy</Link></p>}
            </>
          )}
        </>
      )}
      {footer}
    </section>
  );
}
