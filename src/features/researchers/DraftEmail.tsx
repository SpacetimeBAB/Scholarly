'use client';

// DraftEmail: the large composer for writing to a researcher. The email is on a wide page, a writing guide sits beside it,
// and it can be sent, opened in Gmail or copied. No AI: the outline, subject and paper titles come from the researcher's own data.
// One draft per researcher, saved with the student's account (this browser only when signed out). The address is looked up
// when this opens, never saved, and sending goes from the student's own Gmail (never Scholarly's server).
import { useEffect, useRef, useState } from 'react';
import { DRAFT_MAX, SUBJECT_MAX, dropBackup, updatePreferences } from '../../storage/preferences';
import { recordProgress } from '../../storage/progress';
import { usePreferences } from '../../storage/usePreferences';
import { gmailSendClientId } from '../../lib/gmail-config';
import type { FoundEmail } from '../../lib/researchers/email';
import Modal from '../../ui/Modal';
import { sync } from '../account/engine';
import { useSync } from '../account/syncStore';
import AttachProfile from './AttachProfile';
import ComposerGuide from './ComposerGuide';
import { GUIDE, addAboveSignOff, blanksIn, outline, paragraphAt, promisesPdf, suggestSubject, withPaper, wordCount } from './compose';
import { GMAIL_URL_MAX, gmailComposeUrl, type Publication } from './helpers';
import SaveStatus from './SaveStatus';
import SendGmail from './SendGmail';
import styles from './Composer.module.css';

type Draft = { text: string; subject: string };
type Lookup = { status: 'loading' } | { status: 'done'; found: FoundEmail | null };

export default function DraftEmail({ open, researcherId, name, publications, topic, onClose }: {
  open: boolean; researcherId: string; name: string; publications: Publication[]; topic?: string; onClose: () => void;
}) {
  const stored = usePreferences().drafts[researcherId];
  const starter = outline(name, publications);
  const suggestion = suggestSubject(topic);
  const [unsaved, setUnsaved] = useState<Draft | null>(null); // held on screen if the browser can't store it
  const [deleted, setDeleted] = useState<Draft | null>(null); // the draft just deleted, for Undo
  const [ownSubject, setOwnSubject] = useState<string | null>(null); // once they edit it, an empty box stays empty
  // A new draft starts from the outline and the suggested subject; nothing is saved until they change something
  const text = unsaved?.text ?? stored?.text ?? starter;
  const subject = unsaved?.subject ?? ownSubject ?? stored?.subject ?? suggestion;
  const [typedTo, setTypedTo] = useState<string | null>(null); // the address: held only while this window is open
  const [lookup, setLookup] = useState<Lookup>({ status: 'loading' });
  const [typed, setTyped] = useState(false); // keeps the status up after they erase everything
  const { account, research: saving } = useSync();
  const [notice, setNotice] = useState<string | null>(null);
  const [step, setStep] = useState<number | null>(null); // the guide step being worked on
  const [checking, setChecking] = useState(false); // the "before you open Gmail" reminder
  const box = useRef<HTMLTextAreaElement>(null);

  // Looks up their public work address
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/researchers/${researcherId}/email`, { signal: controller.signal, cache: 'no-store' })
      .then(async (r) => (r.ok ? ((await r.json()) as { found?: FoundEmail | null }).found ?? null : null))
      .then((found) => setLookup({ status: 'done', found }))
      .catch(() => { if (!controller.signal.aborted) setLookup({ status: 'done', found: null }); });
    return () => controller.abort();
  }, [researcherId]);

  const found = lookup.status === 'done' ? lookup.found : null;
  const to = typedTo ?? found?.email ?? '';
  const toNote = typedTo !== null && typedTo !== found?.email ? 'Scholarly never saves the address.'
    : found ? `Public address from ${found.source === 'nsf' ? 'an NSF grant record' : 'their paper'}${found.year ? ` (${found.year})` : ''}. Check it on their university page.`
    : lookup.status === 'loading' ? 'Looking for a public address…' : 'We couldn’t find a public address. Look on their university page.';

  // Saves the message and subject as the student types; AccountSync copies them to the account.
  const change = (next: Partial<Draft>) => {
    const draft = { text, subject, ...next };
    if (next.subject !== undefined) setOwnSubject(next.subject);
    setDeleted(null);
    setChecking(false);
    setTyped(true);
    try {
      updatePreferences((p) => ({ ...p, drafts: { ...p.drafts, [researcherId]: { name, at: new Date().toISOString(), ...draft } } }));
      setUnsaved(null);
      setNotice(null);
    } catch {
      setUnsaved(draft);
      setNotice('This browser could not save the draft. Copy it before closing.');
    }
  };
  // Clears the draft everywhere; Undo writes it back.
  const remove = () => {
    change({ text: '', subject: '' });
    try { if (account) dropBackup(window.localStorage, account, researcherId); } catch { /* blocked: the backup stays on this device */ }
    setDeleted({ text, subject });
  };
  // Closing saves straight away instead of waiting for the pause.
  const close = () => {
    if (account) void sync('research');
    onClose();
  };
  // Copies the draft so it can be pasted into the student's own mail app.
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Draft copied.');
      recordProgress('email', researcherId);
    }
    catch { setNotice('Could not copy. Select the text and copy it yourself.'); }
  };

  // Choosing a guide step puts the cursor in its paragraph
  const goTo = (index: number) => {
    setStep(index);
    const field = box.current;
    if (!field) return;
    const paragraphs = text.split(/(\n\s*\n)/);
    if (paragraphs.length <= index * 2) return;
    const start = paragraphs.slice(0, index * 2).join('').length;
    const blank = blanksIn(text).find((b) => b.start >= start && b.start < start + paragraphs[index * 2].length);
    field.focus({ preventScroll: true });
    field.setSelectionRange(blank?.start ?? start, blank?.end ?? start);
  };
  const follow = () => setStep(Math.min(GUIDE.length - 1, paragraphAt(text, box.current?.selectionStart ?? 0)));
  // Clicking a blank selects all of it, so typing replaces it
  const pick = () => {
    const field = box.current;
    if (!field) return;
    const at = field.selectionStart;
    const blank = field.selectionStart === field.selectionEnd ? blanksIn(text).find((b) => at > b.start && at < b.end) : undefined;
    if (blank) field.setSelectionRange(blank.start, blank.end);
    follow();
  };

  const blanks = blanksIn(text).length;
  const pdf = promisesPdf(text);
  const reminders = [
    blanks > 0 && `${blanks} ${blanks === 1 ? 'blank is' : 'blanks are'} still in your email, like “[your name]”.`,
    pdf && 'Your email says your profile PDF is attached. Gmail won’t add it for you: attach the file with the paperclip before you press Send.',
  ].filter((r): r is string => typeof r === 'string');
  const gmailUrl = gmailComposeUrl({ to, subject, body: text });
  const tooLong = gmailUrl.length > GMAIL_URL_MAX;
  const canSend = gmailSendClientId() !== null; // off until Google approves
  const openStyle = canSend ? styles.secondary : styles.primary;
  const opened = () => { setChecking(false); recordProgress('email', researcherId); };
  const gmailLink = (label: string, className: string) => <a className={className} href={gmailUrl} target="_blank" rel="noopener noreferrer" onClick={opened}>{label}</a>;

  return (
    <Modal open={open} large title={`Draft an email to ${name}`} onClose={close}>
      <div className={styles.composer}>
        <header className={styles.head}>
          <h2>Email to {name}</h2>
          {account !== undefined && unsaved === null && (stored || typed) && <SaveStatus account={account} state={saving} />}
          <span className={styles.spacer} />
          {(stored?.text || stored?.subject) && <button type="button" className={styles.ghost} onClick={remove}>Delete draft</button>}
          <button type="button" className={styles.x} aria-label="Close" onClick={close}>×</button>
        </header>

        <div className={styles.main}>
          {/* The email, on a wide page */}
          <div className={styles.desk}>
            <div className={styles.paper}>
              <div className={styles.line}>
                <label htmlFor="draft-to">To</label>
                <input id="draft-to" name="researcher-email" type="email" value={to} onChange={(e) => { setTypedTo(e.target.value); setChecking(false); }} autoComplete="off" spellCheck={false} aria-describedby="draft-to-note" />
                <p id="draft-to-note">{toNote}</p>
              </div>
              <div className={styles.line}>
                <label htmlFor="draft-subject">Subject</label>
                <input id="draft-subject" name="subject" type="text" className={styles.subject} value={subject} maxLength={SUBJECT_MAX} onChange={(e) => change({ subject: e.target.value })} autoComplete="off" />
                {subject === suggestion && <span className={styles.tag}>Suggested · edit freely</span>}
              </div>
              {/* The textarea sits on a copy of its text that paints the blanks and the current paragraph */}
              <div className={styles.write}>
                <div className={styles.mirror} aria-hidden="true"><Mirror text={text} step={step} /></div>
                <label htmlFor="draft-text" className="sr-only">Your message</label>
                <textarea ref={box} id="draft-text" name="message" value={text} maxLength={DRAFT_MAX} onChange={(e) => { change({ text: e.target.value }); setStep(Math.min(GUIDE.length - 1, paragraphAt(e.target.value, e.target.selectionStart))); }} onClick={pick} onKeyUp={follow} />
              </div>
              {!text && <button type="button" className={`${styles.pill} ${styles.restart}`} onClick={() => change({ text: starter, subject: subject || suggestion })}>Start from the outline</button>}
              <AttachProfile onLine={(line) => change({ text: addAboveSignOff(text, line).slice(0, DRAFT_MAX) })} />
            </div>
          </div>
          <ComposerGuide step={step} onStep={goTo} papers={publications} onPaper={(paper) => change({ text: withPaper(text, paper, publications).slice(0, DRAFT_MAX) })} />
        </div>

        <footer className={styles.foot}>
          {(tooLong || notice || deleted) && (
            <div className={styles.messages}>
              {tooLong && <p role="status">This draft is too long to open in Gmail. Use Copy draft instead.</p>}
              {notice && <p role="status">{notice}</p>}
              {deleted && <p role="status">Draft deleted. <button type="button" className={styles.linkButton} onClick={() => change(deleted)}>Undo</button></p>}
            </div>
          )}
          {/* Last check before leaving for Gmail: blanks still in the text, or a PDF that has to be attached there */}
          {checking && reminders.length > 0 && !tooLong && (
            <div className={styles.check} role="alert">
              <p><strong>Before you open Gmail</strong></p>
              <ul>{reminders.map((r) => <li key={r}>{r}</li>)}</ul>
              <div className={styles.row}>
                {gmailLink('Open Gmail', styles.primary)}
                <button type="button" className={styles.ghost} onClick={() => setChecking(false)}>Keep editing</button>
              </div>
            </div>
          )}
          {/* Safety advice, right where a student is about to make contact */}
          <p className={styles.safety}>Tell a parent or teacher before you write. Bring one of them to any first call or meeting.</p>
          <p className={styles.count}>{blanks > 0 && `${blanks} ${blanks === 1 ? 'blank' : 'blanks'} left · `}{wordCount(text)} words</p>
          {canSend && <SendGmail email={{ to, subject, body: text }} onSent={() => recordProgress('email', researcherId)}
            blocked={blanks > 0 ? 'Fill in the blanks before sending.' : pdf ? 'Send can’t attach your PDF. Use Open in Gmail, or take that line out.' : undefined} />}
          <button type="button" className={styles.secondary} onClick={copy} disabled={!text.trim()}>Copy draft</button>
          {/* Opens Gmail in a new tab; a disabled button until there is a message that fits */}
          {!text.trim() || tooLong
            ? <button type="button" className={openStyle} disabled>Open in Gmail</button>
            : reminders.length > 0
              ? <button type="button" className={openStyle} onClick={() => setChecking(true)}>Open in Gmail</button>
              : gmailLink('Open in Gmail', openStyle)}
        </footer>
      </div>
    </Modal>
  );
}

// The same lines as the textarea, drawn underneath it: blanks are tinted and the current paragraph has a soft band.
function Mirror({ text, step }: { text: string; step: number | null }) {
  // which paragraph each line belongs to
  const paragraph = text.split('\n').map((_, i, lines) => { const upTo = lines.slice(0, i + 1).join('\n'); return paragraphAt(upTo, upTo.length); });
  return text.split('\n').map((line, i) => {
    const marked: React.ReactNode[] = [];
    let end = 0;
    for (const blank of blanksIn(line)) {
      marked.push(line.slice(end, blank.start), <mark key={blank.start}>{line.slice(blank.start, blank.end)}</mark>);
      end = blank.end;
    }
    marked.push(line.slice(end));
    const current = line.trim() !== '' && step !== null && Math.min(GUIDE.length - 1, paragraph[i]) === step;
    return <div key={i} className={current ? styles.current : undefined}>{line ? marked : '\u200b'}</div>;
  });
}
