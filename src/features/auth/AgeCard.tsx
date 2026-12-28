'use client';

// The age question for accounts that haven't answered it (made with Google, or before the check existed).
// Under 13: the account is deleted.
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { ageBlock, signUpDone, blockAge, isOldEnough, SORRY } from '../account/age';
import { deleteAccount } from '../account/deleteAccount';
import styles from './Auth.module.css';
import Agree from './Agree';
import BirthFields, { MONTHS, type Birth } from './BirthFields';

type Step = 'checking' | 'ask' | 'confirm' | 'refused' | 'stuck';

// Where to go afterwards: an app page only, so the address can't send anyone off-site.
function destination() {
  const next = new URLSearchParams(window.location.search).get('next') ?? '';
  return /^\/(dashboard|researchers|papers|profile|projects\/[\w-]+)$/.test(next) ? next : '/dashboard';
}

export default function AgeCard() {
  const [step, setStep] = useState<Step>('checking');
  const [account, setAccount] = useState('');
  const [born, setBorn] = useState<Birth>({ month: '', year: '' });
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const started = useRef(false);

  // Deletes the account. Signing out alone would leave it behind, so a failure offers to try again.
  async function remove(id: string) {
    try {
      await deleteAccount(id);
      setStep('refused');
    } catch {
      setStep('stuck');
    }
  }

  // Looks up the account afresh: it may have answered on another device, or this browser may be blocked.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const { auth } = getSupabaseClient();
    void (async () => {
      const { data: { user } } = await auth.getUser();
      if (!user) { window.location.replace('/login'); return; }
      if (signUpDone(user)) { await auth.refreshSession(); window.location.replace(destination()); return; }
      setAccount(user.id);
      const block = ageBlock(document.cookie);
      if (!block) { setStep('ask'); return; }
      // Only an account made after the block, or the one already being removed, is deleted: an older one may be a relative's.
      // The block's time comes from this device's clock, which can be wrong, so the account must also be brand new by the server's.
      const brandNew = Date.parse(user.last_sign_in_at ?? '') - Date.parse(user.created_at) < 86_400_000;
      if (block.account === user.id || (brandNew && Date.parse(user.created_at) > block.since)) await remove(user.id);
      else { await auth.signOut({ scope: 'local' }); setStep('refused'); }
    })().catch(() => setStep('stuck'));
  }, []);

  // Acts on the confirmed date.
  async function answer() {
    setBusy(true);
    setError('');
    if (!isOldEnough(Number(born.month), Number(born.year))) {
      blockAge(account);
      await remove(account);
    } else {
      const { auth } = getSupabaseClient();
      const { error: failed } = await auth.updateUser({ data: { age_ok: true, terms_ok: new Date().toISOString() } });
      if (!failed) {
        await auth.refreshSession();
        window.location.replace(destination());
        return;
      }
      setError('That didn’t save. Please try again.');
    }
    setBusy(false);
  }

  async function leave() {
    await getSupabaseClient().auth.signOut({ scope: 'local' });
    window.location.replace('/');
  }

  function check(event: FormEvent) {
    event.preventDefault();
    setStep('confirm');
  }

  return (
    <section className={styles.card} aria-labelledby="age-title">
      <h1 id="age-title" className={styles.title}>{step === 'refused' ? 'Scholarly' : 'One quick question'}</h1>
      {step === 'checking' && <p className={styles.sent} role="status">Loading…</p>}
      {step === 'ask' && (
        <form className={styles.form} onSubmit={check}>
          <BirthFields value={born} onChange={setBorn} />
          <Agree checked={agreed} onChange={setAgreed} />
          <button type="submit" className={styles.primary}>Continue</button>
        </form>
      )}
      {step === 'confirm' && (
        <>
          <p className={styles.sent}>You entered <strong>{MONTHS[Number(born.month) - 1]} {born.year}</strong>. Is that right?</p>
          <p className={styles.error} role="alert">{error}</p>
          <button type="button" className={styles.primary} disabled={busy} onClick={() => void answer()}>Yes, continue</button>
          <button type="button" className={styles.quiet} disabled={busy} onClick={() => setStep('ask')}>Change it</button>
        </>
      )}
      {step === 'refused' && (
        <>
          <p className={styles.sent} role="status">{SORRY}</p>
          <Link href="/" className={styles.quiet}>Back to home</Link>
        </>
      )}
      {step === 'stuck' && (
        <>
          <p className={styles.sent} role="alert">Something went wrong. Please try again.</p>
          <button type="button" className={styles.primary} onClick={() => window.location.reload()}>Try again</button>
        </>
      )}
      {step !== 'refused' && <button type="button" className={styles.quiet} disabled={busy} onClick={() => void leave()}>Sign out</button>}
    </section>
  );
}
