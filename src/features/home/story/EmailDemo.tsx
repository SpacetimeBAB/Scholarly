'use client';

// Figure 4 demo: an email writes itself from a talking point, then flies off. Nothing is ever sent.
import { useState } from 'react';
import Figure from './Figure';
import { researchers } from './saved';
import { typed, useDemo } from './useDemo';
import styles from './Story.module.css';

const who = researchers[0]; // the first researcher on the map
const PAPER_TITLE = who?.papers[0].title ?? '';
const LAST_NAME = who?.name.split(' ').pop() ?? '';

const SUBJECT = 'High school student with a question about your work';
const HELLO = `Dear Dr. ${LAST_NAME},\n\nI am a high school student in Miami, curious about gravitational waves. `;
const POINT = `I read "${PAPER_TITLE}" and I would like to ask about it.`;
const END_LINE = '\n\nWould you have 15 minutes to talk?';

// When each part happens, in ticks
const SUBJECT_AT = 5;
const BODY_AT = SUBJECT_AT + SUBJECT.length + 4;
const POINT_AT = BODY_AT + HELLO.length + 8;
const END_AT = POINT_AT + 12;
const SEND_AT = END_AT + END_LINE.length + 20;

export default function EmailDemo({ number }: { number: number }) {
  const [box, demo] = useDemo(SEND_AT + 20);
  const [subject, setSubject] = useState<string | null>(null);
  const [body, setBody] = useState<string | null>(null);
  const [sent, setSent] = useState<boolean | null>(null);
  if (!who) return null;

  const auto = HELLO.slice(0, Math.max(0, demo.tick - BODY_AT)) + (demo.tick >= POINT_AT ? POINT : '') + typed(END_LINE, demo.tick, END_AT);
  const text = body ?? auto;
  const gone = sent ?? demo.tick >= SEND_AT;

  return (
    <Figure number={number} id="email-demo" title="Email drafts" box={box} demo={demo} onReplay={() => { setSubject(null); setBody(null); setSent(null); }}
      lead="Write cold emails right in Scholarly. Pull talking points from their papers, then copy the draft or open it in Gmail, ready to send."
      note="This demo sends nothing and saves nothing."
    >
      <div className={styles.mail}>
        <div className={styles.composer} data-gone={gone || undefined} inert={gone}>
          <p className={styles.rowTitle}>Draft to {who.name}</p>
          <p className={styles.label}>Talking points from their papers</p>
          <button type="button" className={styles.chip} data-on={demo.tick >= POINT_AT && demo.tick < END_AT ? true : undefined}
            onClick={() => setBody(`${text}${text && !text.endsWith('\n') ? '\n' : ''}${POINT}`)}>{PAPER_TITLE}</button>
          <label className={styles.label} htmlFor="demo-subject">Subject</label>
          <input id="demo-subject" name="demo-subject" className={styles.input} autoComplete="off" value={subject ?? typed(SUBJECT, demo.tick, SUBJECT_AT)} onChange={(e) => setSubject(e.target.value)} />
          <label className={styles.label} htmlFor="demo-body">Your message</label>
          <textarea id="demo-body" name="demo-body" className={styles.input} rows={8} value={text} onChange={(e) => setBody(e.target.value)} />
          <button type="button" className={styles.primary} onClick={() => setSent(true)}>Open in Gmail</button>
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
