'use client';

// "Delete account" at the bottom of Profile: asks the student to type "delete", then removes the account at once.
// A sign-in older than 10 minutes has to be repeated first.
import { useState, type FormEvent } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import Modal from '../../ui/Modal';
import { deleteAccount, SignInAgain } from '../account/deleteAccount';
import { saveBeforeLeaving } from '../account/engine';
import { useSync } from '../account/syncStore';
import styles from './Profile.module.css';

export default function DeleteAccount() {
  const { account } = useSync();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false); // the server asked for a fresh sign-in
  const sure = typed.trim().toLowerCase() === 'delete';

  function close() {
    if (busy) return;
    setOpen(false);
    setTyped('');
    setError('');
    setStale(false);
  }

  // Signs out and comes back to this page after logging in.
  async function signInAgain() {
    setBusy(true);
    await saveBeforeLeaving();
    await getSupabaseClient().auth.signOut({ scope: 'local' });
    window.location.replace('/login?mode=login&next=/profile');
  }

  async function remove(event: FormEvent) {
    event.preventDefault();
    if (!sure || !account) return;
    setBusy(true);
    setError('');
    try {
      await deleteAccount(account);
      window.location.replace('/'); // a full load, so nothing of the account stays in memory
    } catch (problem) {
      if (problem instanceof SignInAgain) setStale(true);
      else setError('Your account couldn’t be deleted. Please try again.');
      setBusy(false);
    }
  }

  return (
    <>
      <p className={styles.leave}><button type="button" onClick={() => setOpen(true)}>Delete account</button></p>
      <Modal open={open} title="Delete your account?" onClose={close}>
        <form className={styles.dialog} onSubmit={remove}>
          <h2>Delete your account?</h2>
          <p>This removes your account, saved work and share link. It can’t be undone.</p>
          {stale ? <p role="alert">For your safety, sign in again to delete your account.</p> : (
          <label className={styles.confirm}>
            Type “delete” to confirm
            <input className={styles.link} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
          </label>
          )}
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div>
            <button type="button" className={styles.ghost} disabled={busy} onClick={close}>Keep account</button>
            {stale
              ? <button type="button" className={styles.primary} disabled={busy} onClick={() => void signInAgain()}>Sign in again</button>
              : <button type="submit" className={styles.primary} disabled={!sure || busy}>{busy ? 'Deleting…' : 'Delete account'}</button>}
          </div>
        </form>
      </Modal>
    </>
  );
}
