'use client';

// DraftEmail: the large composer for writing to a researcher. The email is on a wide page, a writing guide sits beside it,
// and it can be sent, opened in Gmail or copied. No AI, and no
// ready-made text: the student writes it, and the subject and paper titles come from the researcher's own data.
// One draft per researcher, saved with the student's account (this browser only when signed out). The address is looked up
// when this opens, never saved, and sending goes from the student's own Gmail (never Scholarly's server).
// Anyone can write a draft; filling in the address, copying and sending need an account.
import Link from 'next/link';
import { useRef, useState } from 'react';
import { DRAFT_MAX, SUBJECT_MAX, dropBackup, updatePreferences } from '../../storage/preferences';
import { recordProgress } from '../../storage/progress';
import { usePreferences } from '../../storage/usePreferences';
import { gmailSendClientId } from '../../lib/gmail-config';
import { newEmail } from '../../storage/outreach';
import Modal from '../../ui/Modal';
import { sync } from '../account/engine';
import { useSync } from '../account/syncStore';
import ReminderOffer from '../emails/ReminderOffer';
import SentQuestion from '../emails/SentQuestion';
import { foundNote, useAddress } from '../emails/useAddress';
import AttachProfile from './AttachProfile';
import ComposerGuide from './ComposerGuide';
import { addAboveSignOff, blanksIn, copiesExample, insertTitle, promisesPdf, suggestSubject, wordCount } from './compose';
import { GMAIL_URL_MAX, gmailComposeUrl, type Publication } from './helpers';
import SaveStatus from './SaveStatus';
import SendGmail from './SendGmail';
import styles from './Composer.module.css';
import { useMember } from './useMember';

type Draft = { text: string; subject: string };

export default function DraftEmail({ open, researcherId, name, university, publications, topic, onClose }: {
  open: boolean; researcherId: string; name: string; university: string; publications: Publication[]; topic?: string; onClose: () => void;
}) {
  const prefs = usePreferences();
  const stored = prefs.drafts[researcherId];
  const listed = prefs.emails[researcherId] && !prefs.emails[researcherId].removed; // already on their list of emails
  const [askSent, setAskSent] = useState(false); // they left for their mail app: did it go?
  const [offer, setOffer] = useState(false); // the one-time question about reminder emails
  const suggestion = suggestSubject(topic);
  const [unsaved, setUnsaved] = useState<Draft | null>(null); // held on screen if the browser can't store it
  const [deleted, setDeleted] = useState<Draft | null>(null); // the draft just deleted, for Undo
  const [ownSubject, setOwnSubject] = useState<string | null>(null); // once they edit it, an empty box stays empty
  // A new draft is empty apart from the suggested subject; nothing is saved until they change something
  const text = unsaved?.text ?? stored?.text ?? '';
  const subject = unsaved?.subject ?? ownSubject ?? stored?.subject ?? suggestion;
  const [typedTo, setTypedTo] = useState<string | null>(null); // the address: held only while this window is open
  const [typed, setTyped] = useState(false); // keeps the status up after they erase everything
  const { account, research: saving } = useSync();
  const [notice, setNotice] = useState<string | null>(null);
  const [checking, setChecking] = useState(false); // the "before you open Gmail" reminder
  const member = useMember();
  const [asking, setAsking] = useState(false); // they pressed copy or send without an account
  const box = useRef<HTMLTextAreaElement>(null);
  const placed = useRef(false); // whether they have put the cursor in the message

  // Looks up their public work address
  const lookup = useAddress(researcherId, member === 'member');

  const found = member === 'member' && lookup.status === 'done' ? lookup.found : null;
  const to = typedTo ?? found?.email ?? '';
  const toNote = typedTo !== null && typedTo !== found?.email ? 'Scholarly never saves the address.'
    : found ? foundNote(found)
    : member === 'out' || member === 'unfinished' ? 'With an account, we fill in a public address when we can find one.'
    : lookup.status === 'loading' ? 'Looking for a public address…' : 'We couldn’t find a public address. Look on their university page.';

  // Saves the message and subject as the student types; AccountSync copies them to the account.
  const change = (next: Partial<Draft>) => {
    const draft = { text, subject, ...next };
    if (next.subject !== undefined) setOwnSubject(next.subject);
    setDeleted(null);
    setChecking(false);
    setAskSent(false); // an edited draft is not the one they left with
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
      if (!listed) setAskSent(true);
    }
    catch { setNotice('Could not copy. Select the text and copy it yourself.'); }
  };

  // Clicking a blank in an older draft selects all of it, so typing replaces it
  const pick = () => {
    const field = box.current;
    if (!field || field.selectionStart !== field.selectionEnd) return;
    const at = field.selectionStart;
    const blank = blanksIn(text).find((b) => at > b.start && at < b.end);
    if (blank) field.setSelectionRange(blank.start, blank.end);
  };
  // Puts a paper title where they are writing, or at the end if they haven't clicked into the message yet
  // (an untouched box reports the very start)
  const addTitle = (paper: Publication) => {
    const field = placed.current ? box.current : null;
    change({ text: insertTitle(text, paper, field?.selectionStart ?? text.length, field?.selectionEnd ?? text.length).slice(0, DRAFT_MAX) });
  };

  const blanks = blanksIn(text).length;
  const pdf = promisesPdf(text);
  const reminders = [
    blanks > 0 && `${blanks} ${blanks === 1 ? 'blank is' : 'blanks are'} still in your email, like “[your name]”.`,
    pdf && 'Your email says your profile PDF is attached. Gmail won’t add it for you: attach the file with the paperclip before you press Send.',
  ].filter((r): r is string => typeof r === 'string');
  const copied = copiesExample(text); // only a nudge: it never blocks sending
  const gmailUrl = gmailComposeUrl({ to, subject, body: text });
  const tooLong = gmailUrl.length > GMAIL_URL_MAX;
  const canSend = gmailSendClientId() !== null; // off until Google approves
  const openStyle = canSend ? styles.secondary : styles.primary;
  // Puts this researcher on their list of emails, with what was sent
  const addToList = () => {
    const first = Object.keys(prefs.emails).length === 0;
    try {
      updatePreferences((p) => ({ ...p, emails: { ...p.emails, [researcherId]: newEmail({ name, university, subject, text }) } }));
      setNotice('Added to your emails. You’ll find them on your Dashboard.');
      if (first) setOffer(true);
    } catch { setNotice('This browser could not add them to your emails.'); }
    setAskSent(false);
  };
  const opened = () => { setChecking(false); recordProgress('email', researcherId); if (!listed) setAskSent(true); };
  const locked = member !== 'member';
  const ask = () => setAsking(true);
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
              {/* The textarea sits on a copy of its text that tints any blanks left in an older draft */}
              <div className={styles.write}>
                <div className={styles.mirror} aria-hidden="true"><Mirror text={text} /></div>
                <label htmlFor="draft-text" className="sr-only">Your message</label>
                <textarea ref={box} id="draft-text" name="message" value={text} maxLength={DRAFT_MAX} onChange={(e) => change({ text: e.target.value })} onClick={pick} onFocus={() => { placed.current = true; }} placeholder="Write your email here. The guide walks you through it." />
              </div>
              <AttachProfile onLine={(line) => change({ text: addAboveSignOff(text, line).slice(0, DRAFT_MAX) })} />
            </div>
          </div>
          <ComposerGuide papers={publications} onPaper={addTitle} />
        </div>

        <footer className={styles.foot}>
          {(tooLong || notice || deleted || copied) && (
            <div className={styles.messages}>
              {copied && <p role="status" className={styles.nudge}>Some of this matches the example. Put it in your own words, so it sounds like you.</p>}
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
          {/* Without an account the draft can be written and read, but not sent from here */}
          {asking && (member === 'out' || member === 'unfinished') && (
            <div className={styles.check} role="alert">
              <p><strong>{member === 'out' ? 'Sign up to send your email' : 'Finish signing up to send your email'}</strong></p>
              <p>{member === 'out' ? 'It’s free. Your draft stays in this browser, and we’ll ask if it’s yours once you’re in.' : 'One quick question first. Your draft is kept.'}</p>
              <div className={styles.row}>
                {member === 'out'
                  ? <><Link href="/login?mode=signup" className={styles.primary}>Sign up</Link><Link href="/login?mode=login" className={styles.secondary}>Log in</Link></>
                  : <Link href="/login/age?next=/researchers" className={styles.primary}>Continue</Link>}
                <button type="button" className={styles.ghost} onClick={() => setAsking(false)}>Keep editing</button>
              </div>
            </div>
          )}
          {/* Safety advice, right where a student is about to make contact */}
          <p className={styles.safety}>Tell a parent or teacher before you write. Bring one of them to any first call or meeting.</p>
          {offer && <ReminderOffer onDone={() => setOffer(false)} />}
          {askSent && !locked ? <SentQuestion question={`Did you send it to ${name}?`} yes="Yes, add to my list" onYes={addToList} onNo={() => setAskSent(false)} /> : <>
          <p className={styles.count}>{blanks > 0 && `${blanks} ${blanks === 1 ? 'blank' : 'blanks'} left · `}{wordCount(text)} words</p>
          {canSend && locked && <button type="button" className={styles.primary} onClick={ask} disabled={member === 'checking' || !text.trim()}>Send</button>}
          {canSend && !locked && <SendGmail email={{ to, subject, body: text }} onSent={() => { recordProgress('email', researcherId); if (!listed) addToList(); }}
            blocked={blanks > 0 ? 'Fill in the blanks before sending.' : pdf ? 'Send can’t attach your PDF. Use Open in Gmail, or take that line out.' : undefined} />}
          <button type="button" className={styles.secondary} onClick={locked ? ask : copy} disabled={member === 'checking' || !text.trim()}>Copy draft</button>
          {/* Opens Gmail in a new tab; a disabled button until there is a message that fits */}
          {!text.trim() || tooLong || member === 'checking'
            ? <button type="button" className={openStyle} disabled>Open in Gmail</button>
            : locked
              ? <button type="button" className={openStyle} onClick={ask}>Open in Gmail</button>
            : reminders.length > 0
              ? <button type="button" className={openStyle} onClick={() => setChecking(true)}>Open in Gmail</button>
              : gmailLink('Open in Gmail', openStyle)}
          </>}
        </footer>
      </div>
    </Modal>
  );
}

// The same lines as the textarea, drawn underneath it with any blanks tinted.
function Mirror({ text }: { text: string }) {
  return text.split('\n').map((line, i) => {
    const marked: React.ReactNode[] = [];
    let end = 0;
    for (const blank of blanksIn(line)) {
      marked.push(line.slice(end, blank.start), <mark key={blank.start}>{line.slice(blank.start, blank.end)}</mark>);
      end = blank.end;
    }
    marked.push(line.slice(end));
    return <div key={i}>{line ? marked : '\u200b'}</div>;
  });
}
