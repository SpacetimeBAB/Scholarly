'use client';

// ShareDialog: creates, copies and turns off the student's share link.
import { useEffect, useState } from 'react';
import type { Figure, Profile } from '../../storage/profile';
import styles from './Profile.module.css';

type State = { status: 'loading' | 'signedOut' } | { status: 'error'; message: string } | { status: 'ready'; token: string | null };

export async function shareRequest(method: 'GET' | 'POST' | 'DELETE', paper?: { profile: Profile; figures: Figure[]; updateOnly?: boolean }): Promise<State> {
  try {
    const response = await fetch('/api/profile/share', {
      method, ...(paper && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(paper) }),
    });
    if (response.status === 401) return { status: 'signedOut' };
    const body = (await response.json()) as { token?: string | null; error?: string };
    return response.ok ? { status: 'ready', token: body.token ?? null } : { status: 'error', message: body.error ?? 'Something went wrong. Try again.' };
  } catch {
    return { status: 'error', message: 'Couldn’t reach Scholarly. Check your connection.' };
  }
}

export default function ShareDialog({ profile, figures, ready, onClose }: { profile: Profile; figures: Figure[]; ready: boolean; onClose: () => void }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  useEffect(() => { void shareRequest('GET').then(setState); }, []);

  async function run(method: 'POST' | 'DELETE') {
    setBusy(true);
    setState(await shareRequest(method, method === 'POST' ? { profile, figures } : undefined));
    setBusy(false);
  }

  const url = state.status === 'ready' && state.token ? `${window.location.origin}/p/${state.token}` : null;
  async function copy(link: string) {
    try { await navigator.clipboard.writeText(link); setCopied('Copied.'); } catch { setCopied('Select the link and copy it.'); }
  }

  return (
    <div className={styles.dialog}>
      <h2>Share your paper</h2>
      {state.status === 'loading' && <p role="status">Checking your link…</p>}
      {state.status === 'signedOut' && <p>Sign in to create a share link. Downloading the PDF works without an account.</p>}
      {state.status === 'error' && <p role="alert">{state.message}</p>}
      {state.status === 'ready' && (url ? (
        <>
          <p>Anyone with this link can read your paper. Send it to professors or post it where you like.</p>
          <input className={styles.link} readOnly value={url} aria-label="Your share link" onFocus={(e) => e.target.select()} />
          <p role="status">{copied}</p>
        </>
      ) : (
        <p>{ready
          ? 'Anyone with the link will see everything on your paper, including your name, schools and pictures. You can turn it off at any time.'
          : 'Publish your latest changes first, then you can create a link.'}</p>
      ))}
      <div>
        <button type="button" className={styles.ghost} onClick={onClose}>Close</button>
        {state.status === 'ready' && url && (
          <>
            <button type="button" className={styles.ghost} disabled={busy} onClick={() => void run('DELETE')}>Turn off link</button>
            <a className={styles.ghost} href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Post on LinkedIn</a>
            <button type="button" className={styles.primary} onClick={() => void copy(url)}>Copy link</button>
          </>
        )}
        {state.status === 'ready' && !url && <button type="button" className={styles.primary} disabled={!ready || busy} onClick={() => void run('POST')}>Create link</button>}
      </div>
    </div>
  );
}
