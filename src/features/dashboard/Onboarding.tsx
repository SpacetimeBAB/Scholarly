'use client';

// Onboarding: pick big fields (or add your own), then subfields, then an optional note about what excites the student.
import { useState } from 'react';
import Modal from '../../ui/Modal';
import { makeInterest, updatePreferences, type Preferences } from '../../storage/preferences';
import { TAXONOMY } from './taxonomy';
import styles from './Onboarding.module.css';

const NOTE_MAX = 300;
const CUSTOM_MAX = 60;

export default function Onboarding({ open, editing, prefs, onClose }: { open: boolean; editing: boolean; prefs: Preferences; onClose?: () => void }) {
  // When editing, start from what the student already saved so nothing is lost.
  const saved = editing ? prefs.interests : [];
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fields, setFields] = useState<string[]>(() => [...new Set(saved.filter((i) => i.subfield).map((i) => i.field))]);
  const [subs, setSubs] = useState<Array<{ field: string; sub: string }>>(() => saved.filter((i) => i.subfield).map((i) => ({ field: i.field, sub: i.subfield! })));
  const [note, setNote] = useState(editing ? prefs.note : '');
  const [customs, setCustoms] = useState<string[]>(() => saved.filter((i) => !i.subfield).map((i) => i.label)); // interests the student typed themselves
  const [draft, setDraft] = useState('');

  const toggle = <T,>(list: T[], item: T, same: (a: T, b: T) => boolean) => (list.some((x) => same(x, item)) ? list.filter((x) => !same(x, item)) : [...list, item]);

  // Saves the choices on this device and closes onboarding.
  const finish = (skipped: boolean) => {
    updatePreferences((p) => {
      // Only subfields of fields that are still selected are kept.
      const interests = skipped ? [] : [...subs.filter((s) => fields.includes(s.field)).map((s) => makeInterest(s.field, s.sub)), ...customs.map((c) => makeInterest(c, null))];
      const activeId = interests.find((i) => i.id === p.activeId)?.id ?? interests[0]?.id ?? null;
      return { ...p, onboarded: true, interests, activeId, note: skipped ? '' : note.trim() };
    });
    onClose?.();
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

  return (
    <Modal open={open} title="Choose what you research" onClose={onClose}>
      <div className={styles.body}>
        <p className={styles.step}>Step {step} of 3</p>
        {step === 1 && (
          <>
            <h2 className={styles.title}>What fields excite you?</h2>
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
            <textarea id="note" name="note" autoComplete="off" className={styles.note} value={note} maxLength={NOTE_MAX} rows={4} placeholder="Optional. Saved on this device only." onChange={(e) => setNote(e.target.value)} />
          </>
        )}
        <div className={styles.actions}>
          {step !== 2 && <button type="button" className={styles.ghost} onClick={() => (editing ? onClose?.() : step === 1 ? finish(true) : finish(false))}>{editing ? 'Cancel' : 'Skip'}</button>}
          {step > 1 && <button type="button" className={styles.ghost} onClick={back}>Back</button>}
          <button
            type="button"
            className={styles.primary}
            disabled={(step === 1 && fields.length + customs.length === 0) || (step === 2 && subs.filter((s) => fields.includes(s.field)).length === 0)}
            onClick={() => (step === 3 ? finish(false) : next())}
          >{step === 3 ? 'Done' : 'Next'}</button>
        </div>
      </div>
    </Modal>
  );
}
