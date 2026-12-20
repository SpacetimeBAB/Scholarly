'use client';

// Onboarding: pick big fields, then subfields, then an optional note about what excites the student.
import { useState } from 'react';
import Modal from '../../ui/Modal';
import { makeInterest, updatePreferences } from '../../storage/preferences';
import { TAXONOMY } from './taxonomy';
import styles from './Onboarding.module.css';

const NOTE_MAX = 300;

export default function Onboarding({ open, onClose }: { open: boolean; onClose?: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fields, setFields] = useState<string[]>([]);
  const [subs, setSubs] = useState<Array<{ field: string; sub: string }>>([]);
  const [note, setNote] = useState('');

  const toggle = <T,>(list: T[], item: T, same: (a: T, b: T) => boolean) => (list.some((x) => same(x, item)) ? list.filter((x) => !same(x, item)) : [...list, item]);

  // Saves the choices on this device and closes onboarding.
  const finish = (skipped: boolean) => {
    updatePreferences((p) => {
      const interests = skipped ? [] : subs.map((s) => makeInterest(s.field, s.sub));
      return { ...p, onboarded: true, interests, activeIds: interests.map((i) => i.id), note: skipped ? '' : note.trim() };
    });
    onClose?.();
  };

  const chosenFields = TAXONOMY.filter((t) => fields.includes(t.field));

  return (
    <Modal open={open} title="Choose what you research" onClose={onClose}>
      <div className={styles.body}>
        <p className={styles.step}>{step} of 3</p>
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
            <textarea id="note" className={styles.note} value={note} maxLength={NOTE_MAX} rows={4} placeholder="Optional. Saved on this device only." onChange={(e) => setNote(e.target.value)} />
          </>
        )}
        <div className={styles.actions}>
          {step !== 2 && <button type="button" className={styles.ghost} onClick={() => (step === 1 ? finish(true) : finish(false))}>Skip</button>}
          {step > 1 && <button type="button" className={styles.ghost} onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}>Back</button>}
          <button
            type="button"
            className={styles.primary}
            disabled={(step === 1 && fields.length === 0) || (step === 2 && subs.length === 0)}
            onClick={() => (step === 3 ? finish(false) : setStep((s) => (s + 1) as 1 | 2 | 3))}
          >{step === 3 ? 'Done' : 'Next'}</button>
        </div>
      </div>
    </Modal>
  );
}
