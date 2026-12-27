'use client';

// "Delete account" at the bottom of Profile: asks the student to type "delete", then removes the account at once.
import { useState, type FormEvent } from 'react';
import Modal from '../../ui/Modal';
import { deleteAccount } from '../account/deleteAccount';
import { useSync } from '../account/syncStore';
import styles from './Profile.module.css';

export default function DeleteAccount() {
  const { account } = useSync();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sure = typed.trim().toLowerCase() === 'delete';

  function close() {
    if (busy) return;
    setOpen(false);
    setTyped('');
    setError('');
  }

  async function remove(event: FormEvent) {
    event.preventDefault();
    if (!sure || !account) return;
    setBusy(true);
    setError('');
    try {
      await deleteAccount(account);
      window.location.replace('/'); // a full load, so nothing of the account stays in memory
    } catch {
      setError('Your account couldn’t be deleted. Please try again.');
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
          <label className={styles.confirm}>
            Type “delete” to confirm
            <input className={styles.link} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div>
            <button type="button" className={styles.ghost} disabled={busy} onClick={close}>Keep account</button>
            <button type="submit" className={styles.primary} disabled={!sure || busy}>{busy ? 'Deleting…' : 'Delete account'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
