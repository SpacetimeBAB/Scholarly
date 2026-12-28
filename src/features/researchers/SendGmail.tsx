'use client';

// SendGmail: the Send button inside the email composer. Asks "send this to …?" first, because sending can't be undone.
import { useEffect, useRef, useState } from 'react';
import { GmailError, askPermission, isEmailAddress, loadGoogle, sendEmail, type Email } from './gmailSend';
import styles from './Researchers.module.css';

type Step = 'idle' | 'confirm' | 'sending' | 'sent';

export default function SendGmail({ email, onSent, blocked }: { email: Email; onSent: () => void; blocked?: string }) {
  const key = JSON.stringify(email);
  // Each step belongs to the exact email it was taken for, so editing anything starts over.
  const [state, setState] = useState<{ key: string; step: Step; message?: string }>({ key, step: 'idle' });
  const [ready, setReady] = useState(false);
  const busy = useRef(false);
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);
  const latest = useRef(key); // so a result still shows if they edited while it was sending
  useEffect(() => { latest.current = key; }, [key]);

  const step = state.key === key || state.step === 'sending' ? state.step : 'idle';
  const message = state.key === key ? state.message : undefined;
  const complete = isEmailAddress(email.to) && email.subject.trim() !== '' && email.body.trim() !== '';

  // First press: shows the question, and gets Google's script ready so its window can open on the next press.
  const review = () => {
    setState({ key, step: 'confirm' });
    loadGoogle().then(() => setReady(true), (error: GmailError) => setState({ key, step: 'idle', message: error.message }));
  };
  // Second press: permission, then send. Closing the composer before permission arrives sends nothing.
  const send = async () => {
    if (busy.current) return;
    busy.current = true;
    const permission = askPermission();
    setState({ key, step: 'sending' });
    try {
      const token = await permission;
      if (!open.current) return;
      await sendEmail(token, email);
      onSent();
      setState({ key: latest.current, step: latest.current === key ? 'sent' : 'idle', message: 'Sent.' });
    } catch (error) {
      setState({ key: latest.current, step: 'idle', message: error instanceof GmailError ? error.message : 'Something went wrong. Check your Gmail Sent folder before trying again.' });
    } finally {
      busy.current = false;
    }
  };

  return (
    <div className={styles.send}>
      {step === 'confirm' ? (
        <div className={styles.confirm} role="group" aria-label="Confirm sending">
          <p className={styles.muted}>Send this email to <strong>{email.to.trim()}</strong>? You can’t undo it.</p>
          <div className={styles.row}>
            <button type="button" className={styles.primary} onClick={send} disabled={!ready}>Yes, send</button>
            <button type="button" className={styles.ghost} onClick={() => setState({ key, step: 'idle' })}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className={styles.primary} onClick={review} disabled={!complete || Boolean(blocked) || step !== 'idle'}>{step === 'sending' ? 'Sending…' : 'Send'}</button>
      )}
      {step === 'idle' && !complete && <p className={styles.muted}>To send, fill in To, Subject and your message.</p>}
      {step === 'idle' && complete && blocked && <p className={styles.muted}>{blocked}</p>}
      <p role="status" className={styles.muted}>{message}</p>
    </div>
  );
}
