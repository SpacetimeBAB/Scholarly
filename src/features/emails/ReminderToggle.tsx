'use client';

// ReminderToggle: "Email me when a follow-up is due". Off until the student ticks it; hidden if it can't be read.
import { useEffect, useState } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { useSync } from '../account/syncStore';
import styles from './Emails.module.css';

// Reads and changes whether this student has reminders on. `on` stays null when that can't be known.
export function useReminders() {
  const { account } = useSync();
  const [state, setState] = useState<{ owner: string; on: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    if (!account) return;
    let open = true;
    (async () => {
      const { data, error } = await getSupabaseClient().from('email_reminders').select('is_on').eq('user_id', account).maybeSingle();
      if (open && !error) setState({ owner: account, on: data?.is_on === true });
    })().catch(() => {});
    return () => { open = false; };
  }, [account]);

  const change = async (on: boolean) => {
    if (!account) return false;
    setBusy(true);
    setProblem(false);
    let saved = false;
    try {
      const table = getSupabaseClient().from('email_reminders');
      // The row is kept when reminders are turned off, so turning them on again may find it already there (23505)
      let { error } = on ? await table.insert({ user_id: account }) : await table.update({ is_on: false }).eq('user_id', account);
      if (on && error?.code === '23505') ({ error } = await getSupabaseClient().from('email_reminders').update({ is_on: true }).eq('user_id', account));
      if (error) throw error;
      setState({ owner: account, on });
      saved = true;
    } catch {
      setProblem(true);
    }
    setBusy(false);
    return saved;
  };

  return { on: account && state?.owner === account ? state.on : null, busy, problem, change };
}

export default function ReminderToggle() {
  const { on, busy, problem, change } = useReminders();
  if (on === null) return null;

  return (
    <div className={styles.reminder}>
      <label>
        <input type="checkbox" checked={on} disabled={busy} onChange={(e) => void change(e.target.checked)} />
        Email me when a follow-up is due
      </label>
      <p>Sent to your account email, once per researcher. Every email has a link to stop.</p>
      {problem && <p role="alert">That couldn’t be saved. Try again.</p>}
    </div>
  );
}
