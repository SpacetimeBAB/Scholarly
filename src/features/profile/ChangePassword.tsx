'use client';

// "Change password" at the bottom of Profile: checks the current password, then saves the new one.
// An account that only uses Google is told there is no Scholarly password to change.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import Modal from '../../ui/Modal';
import Captcha, { turnstileSiteKey, type CaptchaHandle } from '../auth/Captcha';
import { authMessage } from '../auth/errors';
import { hasPassword } from './password';
import styles from './Profile.module.css';

export default function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  function close() {
    if (!busy) setOpen(false);
  }

  return (
    <>
      <p className={styles.leave}><button type="button" className={styles.plain} onClick={() => setOpen(true)}>Change password</button></p>
      {/* No onClose while saving, so the dialog comes back if Escape is pressed twice */}
      <Modal open={open} title="Change your password" onClose={busy ? undefined : close}>
        {/* Made afresh each time it opens, so nothing typed is kept */}
        {open && <PasswordForm busy={busy} setBusy={setBusy} close={close} />}
      </Modal>
    </>
  );
}

// The dialog's contents
function PasswordForm({ busy, setBusy, close }: { busy: boolean; setBusy: (busy: boolean) => void; close: () => void }) {
  const [account, setAccount] = useState<{ email: string; password: boolean } | null>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [token, setToken] = useState<string | null>(null); // from the "are you a person" check, when it is switched on
  const [checkDown, setCheckDown] = useState(false); // the check couldn't start: try anyway, Supabase decides
  const captcha = useRef<CaptchaHandle>(null);

  // Looks up who is signed in and whether they have a password
  useEffect(() => {
    const { auth } = getSupabaseClient();
    void Promise.all([auth.getSession(), auth.getClaims()]).then(([{ data: { session } }, { data: claims }]) => {
      const user = session?.user;
      if (user?.email) setAccount({ email: user.email, password: hasPassword(user.app_metadata.providers, claims?.claims.amr) });
      else setError('Log in again to change your password.');
    }).catch(() => setError(authMessage({})));
  }, []);

  // Signs in with the current password to prove it is theirs, then saves the new one
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!account) return;
    setError('');
    if (turnstileSiteKey() && !token && !checkDown) { setError('Finish the security check first.'); return; }
    setBusy(true);
    const { auth } = getSupabaseClient();
    try {
      const { error: wrong } = await auth.signInWithPassword({ email: account.email, password: current, options: { captchaToken: token ?? undefined } });
      if (wrong) setError(wrong.code === 'invalid_credentials' ? 'Your current password isn’t right.' : authMessage(wrong));
      else {
        const { error: failed } = await auth.updateUser({ password: next, current_password: current });
        if (failed) setError(authMessage(failed));
        else setDone(true);
      }
    } catch {
      setError(authMessage({}));
    }
    captcha.current?.reset(); // each check works for one try
    setBusy(false);
  }

  const heading = <h2>{done ? 'Password changed' : 'Change your password'}</h2>;

  if (!account) return (
    <div className={styles.dialog}>
      {heading}
      <p role="status">{error || 'Loading…'}</p>
      <div><button type="button" className={styles.ghost} onClick={close}>Close</button></div>
    </div>
  );

  if (done || !account.password) return (
    <div className={styles.dialog}>
      {heading}
      <p role="status">{done ? 'Use your new password the next time you log in.' : 'You log in with Google, so there’s no Scholarly password to change. You manage your password in your Google account.'}</p>
      <div><button type="button" className={styles.primary} onClick={close}>Done</button></div>
    </div>
  );

  return (
    <form className={styles.dialog} onSubmit={save}>
      {heading}
      {/* Lets password managers know which account this is */}
      <input type="email" name="email" autoComplete="username" value={account.email} readOnly hidden />
      <label className={styles.confirm}>
        Current password
        <input type="password" className={styles.link} autoComplete="current-password" required value={current} onChange={(event) => setCurrent(event.target.value)} />
      </label>
      <label className={styles.confirm}>
        New password
        <input type="password" className={styles.link} autoComplete="new-password" required value={next} onChange={(event) => setNext(event.target.value)} />
      </label>
      <p className={styles.hint}>Forgot it? Sign out, then use “Forgot password?” when you log in.</p>
      <Captcha ref={captcha} onToken={setToken} onProblem={() => setCheckDown(true)} />
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div>
        <button type="button" className={styles.ghost} disabled={busy} onClick={close}>Cancel</button>
        <button type="submit" className={styles.primary} disabled={!current || !next || busy}>{busy ? 'Saving…' : 'Save password'}</button>
      </div>
    </form>
  );
}
