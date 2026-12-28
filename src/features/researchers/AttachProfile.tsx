'use client';

// AttachProfile: "Attach my profile paper". Writes a visible, editable line with the student's share link, or one for the PDF they add in Gmail.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { emptyProfile, getFigures, getProfile, signature, subscribeProfile, type Figure } from '../../storage/profile';
import Modal from '../../ui/Modal';
import ShareDialog, { shareRequest } from '../profile/ShareDialog';
import { PDF_LINE, linkLine } from './compose';
import styles from './Composer.module.css';

const EMPTY = emptyProfile();
const NO_FIGURES: Figure[] = [];

export default function AttachProfile({ onLine }: { onLine: (line: string) => void }) {
  const profile = useSyncExternalStore(subscribeProfile, getProfile, () => EMPTY);
  const figures = useSyncExternalStore(subscribeProfile, getFigures, () => NO_FIGURES);
  const [menu, setMenu] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; profileLink?: boolean }>({ text: '' });
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // The link arrives after a request, so it is written into the draft as it is then (not as it was at the click),
  // and not at all if the composer has been closed in the meantime.
  const write = useRef(onLine);
  useEffect(() => { write.current = onLine; });
  const open = useRef(true);
  useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);
  const ready = profile.published !== null && profile.published.signature === signature(profile, figures);

  // The menu closes on a press elsewhere
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [menu]);

  // Writes the link line if sharing is already on; otherwise returns what stands in the way.
  const insertLink = async (): Promise<'added' | 'off' | 'signedOut' | 'error'> => {
    const state = await shareRequest('GET');
    if (!open.current) return 'error';
    if (state.status !== 'ready') return state.status === 'signedOut' ? 'signedOut' : 'error';
    if (!state.token) return 'off';
    write.current(linkLine(`${window.location.origin}/${state.name ? `@${state.name.handle}` : `p/${state.token}`}`));
    setNote({ text: 'Your link is in the email above your sign-off. Reword it as you like.' });
    return 'added';
  };

  const addLink = async () => {
    setMenu(false);
    setBusy(true);
    setNote({ text: 'Checking your share link…' });
    const result = await insertLink();
    setBusy(false);
    if (result === 'signedOut') setNote({ text: 'Log in to share your profile with a link.' });
    else if (result === 'error') setNote({ text: 'Couldn’t check your share link. Try again.' });
    else if (result === 'off') {
      setNote({ text: '' });
      if (ready) setSharing(true); // they turn sharing on themselves, knowing what it does
      else setNote({ text: 'Publish your profile paper first, then add its link.', profileLink: true });
    }
  };
  // Back from the share window: add the line if they turned sharing on.
  const shared = async () => {
    setSharing(false);
    if ((await insertLink()) !== 'added') setNote({ text: '' });
  };
  const addPdf = () => {
    setMenu(false);
    onLine(PDF_LINE);
    setNote({ text: 'Download the PDF from your profile, then add it in Gmail with the paperclip.', profileLink: true });
  };

  return (
    <div className={styles.attach} ref={box} onKeyDown={(e) => { if (e.key === 'Escape' && menu) { e.preventDefault(); e.stopPropagation(); setMenu(false); button.current?.focus(); } }}>
      {menu && (
        <div className={styles.menu} role="group" aria-label="How to attach">
          <button type="button" onClick={() => void addLink()}><strong>Add a link to it</strong><span>Turns sharing on: anyone with the link can read your paper.</span></button>
          <button type="button" onClick={addPdf}><strong>Save it as a PDF</strong><span>Then add the file in Gmail with the paperclip.</span></button>
        </div>
      )}
      <button ref={button} type="button" className={styles.pill} aria-expanded={menu} disabled={busy} onClick={() => setMenu(!menu)}>
        <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4 1.5h5L12.5 5v9.5h-8.5zM9 1.5V5h3.5M6 8.5h4.5M6 11h4.5" /></svg>
        Attach my profile paper
      </button>
      <p role="status" className={styles.note}>
        {note.text} {note.profileLink && <Link href="/profile" target="_blank">Open my profile ↗</Link>}
      </p>
      <Modal open={sharing} title="Share your paper" onClose={() => void shared()}>
        <ShareDialog profile={profile} figures={figures} ready={ready} onClose={() => void shared()} />
      </Modal>
    </div>
  );
}
