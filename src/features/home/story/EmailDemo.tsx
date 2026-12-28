'use client';

// Figure 4 demo: a small version of the email composer. The outline's blanks fill themselves in beside the
// writing guide, the profile paper is attached, and the email flies off. Nothing is ever sent, and no address is kept.
import { useRef, useState } from 'react';
import Figure from './Figure';
import { researchers } from './saved';
import { typed, useDemo } from './useDemo';
import styles from './Story.module.css';

const who = researchers[0]; // the first researcher on the map
const LAST_NAME = who?.name.split(' ').pop() ?? '';
const SUBJECT = 'High school student: a question about your work on gravitational waves';
const PROFILE_LINE = 'I’ve put together a Scholarly profile, where you can see what I’ve worked on so far: bescholarly.org/@yourname';

// The composer's six steps (the same as in the app)
const GUIDE = [
  'Greet them by title and last name', 'Say who you are', 'Show you read their work',
  'Ask your question or share your idea', 'Connect it to their work', 'Make a small ask',
];

// The blanks, in the order they fill: what each asks for, the example typed into it, and its guide step
const BLANKS = [
  { ask: 'your name', fill: 'Your Name', step: 1 },
  { ask: 'grade', fill: 'junior', step: 1 },
  { ask: 'your high school', fill: 'a Miami high school', step: 1 },
  { ask: 'one or two skills or projects', fill: 'Python and optics', step: 1 },
  { ask: 'one specific finding', fill: 'the seesaw scale', step: 2 },
  { ask: 'your question or idea', fill: 'what we could hear next', step: 3 },
  { ask: 'the link', fill: 'I study these waves', step: 4 },
  { ask: 'something you could do', fill: 'data analysis', step: 4 },
  { ask: 'days and times', fill: 'weekday afternoons', step: 5 },
];

// When each part happens, in ticks
const SUBJECT_AT = 2;
const STARTS = BLANKS.reduce<number[]>((at, _, i) => [...at, i ? at[i - 1] + BLANKS[i - 1].fill.length + 6 : SUBJECT_AT + SUBJECT.length + 4], []);
const ATTACH_AT = STARTS[STARTS.length - 1] + BLANKS[BLANKS.length - 1].fill.length + 12;
const SEND_AT = ATTACH_AT + 35;

export default function EmailDemo({ number }: { number: number }) {
  const [box, demo] = useDemo(SEND_AT + 20);
  const [subject, setSubject] = useState<string | null>(null);
  const [values, setValues] = useState<Record<number, string>>({});
  const [paper, setPaper] = useState(0);
  const [attached, setAttached] = useState<boolean | null>(null);
  const [sent, setSent] = useState<boolean | null>(null);
  const [chosen, setChosen] = useState<number | null>(null); // the guide step the visitor is on
  const blanks = useRef<(HTMLInputElement | null)[]>([]);
  if (!who) return null;

  const hasProfile = attached ?? demo.tick >= ATTACH_AT;
  const gone = sent ?? demo.tick >= SEND_AT;
  const writing = STARTS.filter((start) => demo.tick >= start).length - 1;
  const step = chosen ?? (writing < 0 ? 0 : BLANKS[writing].step);
  const current = who.papers[paper] ?? who.papers[0];

  // One blank of the outline: a tinted box that fills itself, and can be retyped
  const blank = (i: number) => {
    const value = values[i] ?? typed(BLANKS[i].fill, demo.tick, STARTS[i]);
    return (
      <input ref={(el) => { blanks.current[i] = el; }} name={`demo-blank-${i}`} className={styles.blank} aria-label={BLANKS[i].ask} autoComplete="off"
        value={value} placeholder={`[${BLANKS[i].ask}]`} style={{ width: `${(value || `[${BLANKS[i].ask}]`).length + 1}ch` }}
        onFocus={() => setChosen(BLANKS[i].step)} onChange={(e) => setValues((v) => ({ ...v, [i]: e.target.value }))} />
    );
  };

  return (
    <Figure wide number={number} id="email-demo" title="Email drafts" box={box} demo={demo}
      onReplay={() => { setSubject(null); setValues({}); setPaper(0); setAttached(null); setSent(null); setChosen(null); }}
      lead="Write cold emails right in Scholarly, with a writing guide beside the page. Their public address fills in when one is found, and your profile paper attaches with one tap. Then copy the draft or open it in Gmail."
      note="This demo sends nothing and saves nothing."
    >
      <div className={styles.mail}>
        <div className={styles.composer} data-gone={gone || undefined} inert={gone}>
          {/* The email, on its page */}
          <div className={styles.sheet}>
            <p className={styles.field}><span className={styles.label}>To</span> {who.name} <span className={styles.meta}>Their public address fills in here. It isn’t shown on this page.</span></p>
            <label className={styles.label} htmlFor="demo-subject">Subject</label>
            <textarea id="demo-subject" name="demo-subject" className={styles.input} rows={2} autoComplete="off" value={subject ?? typed(SUBJECT, demo.tick, SUBJECT_AT)} onChange={(e) => setSubject(e.target.value)} />
            <div className={styles.body}>
              <p>Good morning Dr. {LAST_NAME},</p>
              <p>My name is {blank(0)}, and I am a {blank(1)} at {blank(2)}. I have worked on {blank(3)}.</p>
              <p>I read your paper “{current.title}” ({current.year}). The part that stayed with me was {blank(4)}.</p>
              <p>It made me wonder {blank(5)}.</p>
              <p>I think this connects to your work because {blank(6)}, and I would like to help with {blank(7)}.</p>
              <p>Would you have 20 minutes to talk? I am free {blank(8)}. If this is not a fit, is there someone you would suggest?</p>
              {hasProfile && <p className={styles.added}>{PROFILE_LINE}</p>}
              <p>Thank you for your time,<br />{values[0] ?? typed(BLANKS[0].fill, demo.tick, STARTS[0])}</p>
            </div>
            <button type="button" className={styles.chip} aria-pressed={hasProfile} onClick={() => setAttached(!hasProfile)}>Attach my profile paper</button>
          </div>
          {/* The writing guide */}
          <aside className={styles.guide} aria-label="Writing guide">
            <ol className={styles.steps}>
              {GUIDE.map((title, i) => (
                <li key={title}>
                  <button type="button" className={styles.row} aria-pressed={i === step}
                    onClick={() => { setChosen(i); blanks.current[BLANKS.findIndex((b) => b.step === i)]?.focus({ preventScroll: true }); }}>
                    {i + 1}. {title}
                  </button>
                </li>
              ))}
            </ol>
            <p className={styles.label}>From their papers, tap to add:</p>
            <p className={styles.tags}>{who.papers.map((p, i) => <button key={p.title} type="button" className={styles.chip} aria-pressed={i === paper} onClick={() => setPaper(i)}>{p.title} ({p.year})</button>)}</p>
          </aside>
          <div className={styles.foot}>
            <p className={styles.meta}>Tell a parent or teacher before you write. Bring one of them to any first call or meeting.</p>
            <button type="button" className={styles.primary} onClick={() => setSent(true)}>Open in Gmail</button>
          </div>
        </div>
        {gone && (
          <div className={styles.sent} role="status">
            <p className={styles.rowTitle}>Off it goes</p>
            <p className={styles.meta}>In Scholarly your draft opens in Gmail, and you press Send there.</p>
            <button type="button" className={styles.ghost} onClick={() => setSent(false)}>Back to the draft</button>
          </div>
        )}
      </div>
    </Figure>
  );
}
