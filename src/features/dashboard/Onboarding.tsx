'use client';

// Onboarding: pick big fields (or add your own), then subfields, then an optional note about what excites the student.
// The first pick is required: at least one area, with no way to skip.
// A first-time signed-in student is then invited to start their profile.
// Editing opens in a modal; the first pick is a card on the Welcome screen's Earth.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Modal from '../../ui/Modal';
import { useSync } from '../account/syncStore';
import { makeInterest, updatePreferences, type Preferences } from '../../storage/preferences';
import { TAXONOMY } from './taxonomy';
import styles from './Onboarding.module.css';

const NOTE_MAX = 300;
const CUSTOM_MAX = 60;

export default function Onboarding({ open, editing, prefs, onDone, onClose, onInvite, onLogin }: {
  open: boolean; editing: boolean; prefs: Preferences; onDone: () => void; onClose: () => void;
  onInvite?: () => void; // tells the Welcome screen the profile invite is showing
  onLogin?: () => void; // "I have an account", for signed-out students
}) {
  // When editing, start from what the student already saved so nothing is lost.
  const saved = editing ? prefs.interests : [];
  const signedIn = Boolean(useSync().account);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [invite, setInvite] = useState(false); // the "start your profile" screen
  const [hasProfilePage, setHasProfilePage] = useState(false);
  const [fields, setFields] = useState<string[]>(() => [...new Set(saved.filter((i) => i.subfield).map((i) => i.field))]);
  const [subs, setSubs] = useState<Array<{ field: string; sub: string }>>(() => saved.filter((i) => i.subfield).map((i) => ({ field: i.field, sub: i.subfield! })));
  const [note, setNote] = useState(editing ? prefs.note : '');
  const [customs, setCustoms] = useState<string[]>(() => saved.filter((i) => !i.subfield).map((i) => i.label)); // interests the student typed themselves
  const [draft, setDraft] = useState('');

  const toggle = <T,>(list: T[], item: T, same: (a: T, b: T) => boolean) => (list.some((x) => same(x, item)) ? list.filter((x) => !same(x, item)) : [...list, item]);

  // Only invites to the profile if that page exists (remove this check once the profile page has shipped).
  useEffect(() => {
    if (!open || editing) return;
    void fetch('/profile', { method: 'HEAD' }).then((response) => setHasProfilePage(response.ok), () => {});
  }, [open, editing]);

  // Saves the choices (AccountSync copies them to the account), then shows the profile invite (first time only) or closes.
  const finish = () => {
    try {
      updatePreferences((p) => {
        // Only subfields of fields that are still selected are kept.
        const interests = [...subs.filter((s) => fields.includes(s.field)).map((s) => makeInterest(s.field, s.sub)), ...customs.map((c) => makeInterest(c, null))];
        const activeId = interests.find((i) => i.id === p.activeId)?.id ?? interests[0]?.id ?? null;
        return { ...p, onboarded: true, interests, activeId, note: note.trim() };
      });
    } catch {
      // The browser can't store it (private mode or full): the choice still holds until the page closes.
    }
    onDone();
    if (!editing && signedIn && hasProfilePage) { setInvite(true); onInvite?.(); } // the profile needs an account
    else onClose();
  };

  // Adds a typed interest (no duplicates, trimmed).
  const addCustom = () => {
    const text = draft.trim().replace(/\s+/g, ' ');
    if (text.length >= 2 && !customs.some((c) => c.toLowerCase() === text.toLowerCase())) setCustoms((list) => [...list, text]);
    setDraft('');
  };
  // Step 2 only exists when fields were picked; typed interests alone go straight to the note.
  const next = () => setStep((s) => (s === 1 && fields.length === 0 ? 3 : ((s + 1) as 1 | 2 | 3)));
  const back = () => setStep((s) => (s === 3 && fields.length === 0 ? 1 : ((s - 1) as 1 | 2 | 3)));

  const chosenFields = TAXONOMY.filter((t) => fields.includes(t.field));

  const content = (
    <>
      {invite ? (
        // Invite to the profile: optional, "Not now" (or Escape) just closes.
        <div className={styles.body}>
          <h2 className={styles.title}>Start your profile</h2>
          <p className={styles.lead}>It reads like a research paper about you. Fill in as much as you like. Only you can see it unless you share it.</p>
          <div className={styles.actions}>
            <button type="button" className={styles.ghost} onClick={onClose}>Not now</button>
            <Link href="/profile" className={styles.primary} onClick={onClose}>Start my profile</Link>
          </div>
        </div>
      ) : (
      <div className={`${styles.body} ${editing ? '' : styles.onEarth}`}>
        <p className={styles.step}>Step {step} of 3</p>
        {step === 1 && (
          <>
            <h2 className={styles.title}>What fields excite you?</h2>
            {!editing && <p className={styles.lead}>Pick at least one.</p>}
            <ul className={styles.chips}>
              {TAXONOMY.map((t) => (
                <li key={t.field}>
                  <button type="button" className={styles.chip} aria-pressed={fields.includes(t.field)} onClick={() => setFields((f) => toggle(f, t.field, (a, b) => a === b))}>{t.field}</button>
                </li>
              ))}
            </ul>
            <form className={styles.custom} onSubmit={(e) => { e.preventDefault(); addCustom(); }}>
              <label className="sr-only" htmlFor="custom-interest">Add your own interest</label>
              <input id="custom-interest" name="custom-interest" autoComplete="off" className={styles.customInput} value={draft} maxLength={CUSTOM_MAX} placeholder="Add your own, like dark matter…" onChange={(e) => setDraft(e.target.value)} />
              <button type="submit" className={styles.ghost} disabled={draft.trim().length < 2}>Add</button>
            </form>
            {customs.length > 0 && (
              <ul className={styles.chips} aria-label="Your own interests">
                {customs.map((c) => (
                  <li key={c}><button type="button" className={styles.chip} aria-pressed="true" aria-label={`Remove ${c}`} onClick={() => setCustoms((list) => list.filter((x) => x !== c))}>{c} ✕</button></li>
                ))}
              </ul>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <h2 className={styles.title}>Which subfields?</h2>
            {chosenFields.map((t) => (
              <section key={t.field} className={styles.group}>
                <h3 className={styles.groupName}>{t.field}</h3>
                <ul className={styles.chips}>
                  {t.subfields.map((sub) => (
                    <li key={sub}>
                      <button type="button" className={styles.chip} aria-pressed={subs.some((s) => s.sub === sub && s.field === t.field)} onClick={() => setSubs((list) => toggle(list, { field: t.field, sub }, (a, b) => a.sub === b.sub && a.field === b.field))}>{sub}</button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
        {step === 3 && (
          <>
            <h2 className={styles.title}>Anything else on your mind?</h2>
            <label className="sr-only" htmlFor="note">What excites you</label>
            <textarea id="note" name="note" autoComplete="off" className={styles.note} value={note} maxLength={NOTE_MAX} rows={4} placeholder={signedIn ? 'Optional. Only you can see it.' : 'Optional. Saved on this device only.'} onChange={(e) => setNote(e.target.value)} />
          </>
        )}
        <div className={styles.actions}>
          {step === 1 && onLogin && <button type="button" className={styles.haveAccount} onClick={onLogin}>I have an account</button>}
          {step !== 2 && (editing || step === 3) && <button type="button" className={styles.ghost} onClick={editing ? onClose : finish}>{editing ? 'Cancel' : 'Skip'}</button>}
          {step > 1 && <button type="button" className={styles.ghost} onClick={back}>Back</button>}
          <button
            type="button"
            className={styles.primary}
            disabled={(step === 1 && fields.length + customs.length === 0) || (step === 2 && subs.filter((s) => fields.includes(s.field)).length === 0)}
            onClick={() => (step === 3 ? finish() : next())}
          >{step === 3 ? 'Done' : 'Next'}</button>
        </div>
      </div>
      )}
    </>
  );
  if (!editing) return <div className={styles.paper}>{content}</div>;
  return <Modal open={open} title="Choose what you research" onClose={onClose}>{content}</Modal>;
}
