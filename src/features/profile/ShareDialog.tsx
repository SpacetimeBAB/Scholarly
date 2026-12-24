'use client';

// ShareDialog: picks the student's @name, then creates, copies and turns off their share link.
import { useEffect, useState } from 'react';
import type { Figure, Profile } from '../../storage/profile';
import { HANDLE_CHANGE_DAYS, HANDLE_PROBLEMS, isHandle, suggestHandle } from './handle';
import styles from './Profile.module.css';

type Name = { handle: string; changeableAt: string };
// `name` is missing when @names aren't switched on yet, and null before the student picks one.
type State = { status: 'loading' | 'signedOut' } | { status: 'error'; message: string } | { status: 'ready'; token: string | null; name?: Name | null };

export async function shareRequest(method: 'GET' | 'POST' | 'DELETE', paper?: { profile: Profile; figures: Figure[]; updateOnly?: boolean }): Promise<State> {
  try {
    const response = await fetch('/api/profile/share', {
      method, ...(paper && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(paper) }),
    });
    if (response.status === 401) return { status: 'signedOut' };
    const body = (await response.json()) as { token?: string | null; name?: Name | null; error?: string };
    return response.ok ? { status: 'ready', token: body.token ?? null, name: body.name } : { status: 'error', message: body.error ?? 'Something went wrong. Try again.' };
  } catch {
    return { status: 'error', message: 'Couldn’t reach Scholarly. Check your connection.' };
  }
}

export default function ShareDialog({ profile, figures, ready, onClose }: { profile: Profile; figures: Figure[]; ready: boolean; onClose: () => void }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [name, setName] = useState<Name | null | undefined>(undefined);
  const [draft, setDraft] = useState(() => suggestHandle(profile.name)); // what's typed in the name box
  const [renaming, setRenaming] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [openedAt] = useState(() => Date.now());

  useEffect(() => {
    void shareRequest('GET').then((next) => {
      setState(next);
      if (next.status === 'ready') setName(next.name);
    });
  }, []);

  // Saves the typed name; true if it worked.
  async function claim(): Promise<boolean> {
    setProblem('');
    if (!isHandle(draft)) { setProblem(HANDLE_PROBLEMS.invalid); return false; }
    try {
      const response = await fetch('/api/profile/handle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: draft }) });
      if (!response.ok) {
        setProblem(((await response.json()) as { error?: string }).error ?? 'Something went wrong. Try again.');
        return false;
      }
    } catch {
      setProblem('Couldn’t reach Scholarly. Check your connection.');
      return false;
    }
    // Changing only the capitals doesn't restart the wait before the next change.
    const sameName = name?.handle.toLowerCase() === draft.toLowerCase();
    setName({ handle: draft, changeableAt: sameName ? name!.changeableAt : new Date(Date.now() + HANDLE_CHANGE_DAYS * 86_400_000).toISOString() });
    setRenaming(false);
    setCopied('');
    return true;
  }

  async function saveName() {
    setBusy(true);
    await claim();
    setBusy(false);
  }

  async function createLink() {
    if (!ready || busy) return; // pressing Enter in the name box gets here too, not only the button
    setBusy(true);
    // A first link takes the name in the box with it.
    if (name !== null || (await claim())) setState(await shareRequest('POST', { profile, figures }));
    setBusy(false);
  }

  async function turnOff() {
    setBusy(true);
    setState(await shareRequest('DELETE'));
    setBusy(false);
  }

  const token = state.status === 'ready' ? state.token : null;
  const url = token ? `${window.location.origin}/${name ? `@${name.handle}` : `p/${token}`}` : null;
  const picking = name === null || renaming;
  const canRename = Boolean(name && Date.parse(name.changeableAt) <= openedAt);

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

      {/* The @name: picked here, shown once chosen */}
      {state.status === 'ready' && picking && (
        <form onSubmit={(e) => { e.preventDefault(); void (url || renaming ? saveName() : createLink()); }}>
          <label className={styles.handle}>
            Your link name
            <span><span className={styles.prefix} aria-hidden="true"><span>{window.location.host}</span>/@</span>
              <input name="link-name" autoComplete="off" translate="no" value={draft} maxLength={30} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => { setDraft(e.target.value.trim()); setProblem(''); }} />
            </span>
          </label>
          <p className={styles.hint}>
            Don’t use your birthday or other personal details. A name is easier to guess than a random link, so someone could find your paper while sharing is on.
            You can change it once every {HANDLE_CHANGE_DAYS} days{renaming ? ', and your old @name link will stop working' : ''}.
          </p>
          {problem && <p role="alert" className={styles.error}>{problem}</p>}
          {(url || renaming) && (
            <div>
              {renaming && <button type="button" className={styles.ghost} onClick={() => { setRenaming(false); setProblem(''); }}>Cancel</button>}
              <button type="submit" className={styles.ghost} disabled={busy}>Use this name</button>
            </div>
          )}
        </form>
      )}
      {state.status === 'ready' && name && !renaming && (
        <p className={styles.hint}>
          {!url && <>Your link will be {window.location.host}/@{name.handle}. </>}
          {canRename
            ? <button type="button" className={styles.remove} onClick={() => { setDraft(name.handle); setRenaming(true); }}>Change name</button>
            : `You can change your name after ${new Date(name.changeableAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.`}
        </p>
      )}

      <div>
        <button type="button" className={styles.ghost} onClick={onClose}>Close</button>
        {state.status === 'ready' && url && (
          <>
            <button type="button" className={styles.ghost} disabled={busy} onClick={() => void turnOff()}>Turn off link</button>
            <a className={styles.ghost} href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Post on LinkedIn</a>
            <button type="button" className={styles.primary} onClick={() => void copy(url)}>Copy link</button>
          </>
        )}
        {state.status === 'ready' && !url && <button type="button" className={styles.primary} disabled={!ready || busy || renaming} onClick={() => void createLink()}>Create link</button>}
      </div>
    </div>
  );
}
