'use client';

// Figure 4 demo: a small version of the email composer. An email is written on an empty page while the guide beside
// it says what goes where, the profile paper is attached, and it flies off. Nothing is ever sent, and no address is kept.
import { useRef, useState } from 'react';
import Figure from './Figure';
import { researchers } from './saved';
import { typed, useDemo } from './useDemo';
import styles from './Story.module.css';

const who = researchers[0]; // the first researcher on the map
const LAST_NAME = who?.name.split(' ').pop() ?? '';
const SUBJECT = 'High school student: a question about your work on gravitational waves';
const PROFILE_LINE = 'I’ve put together a Scholarly profile, where you can see what I’ve worked on so far: bescholarly.org/@yourname';

// The composer's six steps and their tips (the same as in the app)
const GUIDE = [
  { title: 'Greet them by title and last name', tip: '“Dr.” or “Professor”, then the last name. Never a first name.' },
  { title: 'Say who you are', tip: 'Name, grade, school, and the one or two things you can already do. Keep it short.' },
  { title: 'Show you read their work', tip: 'Name one paper and one thing in it. This is what tells them the email is only for them.' },
  { title: 'Ask your question or share your idea', tip: 'One clear question or idea is stronger than three.' },
  { title: 'Connect it to their work', tip: 'Why them? Say what you could help with or bring.' },
  { title: 'Make a small ask', tip: 'A short call, when you are free, and an easy way to say no. Leave out your phone and home address.' },
];

// The email the demo writes: paragraph N answers guide step N
const PARAGRAPHS = [
  `Good morning Dr. ${LAST_NAME},`,
  'My name is Your Name, and I am a junior at a Miami high school. I build small optics projects and can work in Python.',
  who?.emailLine ?? '', // about their own paper, so it follows whoever is shown
  'Which signal would you look for first, and with which detector?',
  'I have been practicing how to pull weak signals out of noisy data, and I would like to try that on something real.',
  'Would you have 20 minutes to talk? I am free weekday afternoons. If this is not a fit, is there someone you would suggest?',
];
const SIGN_OFF = 'Thank you for your time,\nYour Name';
const LETTER = [...PARAGRAPHS, SIGN_OFF].join('\n\n');

// The invented example from the app's Example tab
const EXAMPLE = [
  'Good afternoon Dr. Okafor,',
  'My name is Sam Rivera, and I am a junior at Lakeview High School. I have spent two summers logging insects in our school garden and I can work with spreadsheets and a little Python.',
  'I read your 2025 paper on night pollinators in city parks. I did not expect streetlights to change which moths visited.',
  'I wondered whether warmer-colored bulbs would change that. Our garden has both kinds nearby, so I could help collect counts for a small comparison.',
  'Would you have 20 minutes to talk? I am free weekdays after 3:30. If this is not a fit, I would be grateful for another name.',
];

// Puts a sentence in its own paragraph above the sign-off
const above = (text: string, line: string) => {
  const at = text.lastIndexOf('\n\nThank you');
  return at < 0 ? `${text.trimEnd()}\n\n${line}`.trimStart() : `${text.slice(0, at)}\n\n${line}${text.slice(at)}`;
};

// When each part happens, in ticks (the body is written a few letters at a time)
const SUBJECT_AT = 2;
const BODY_AT = SUBJECT_AT + SUBJECT.length + 4;
const SPEED = 3;
const ATTACH_AT = BODY_AT + Math.ceil(LETTER.length / SPEED) + 12;
const SEND_AT = ATTACH_AT + 35;

export default function EmailDemo({ number }: { number: number }) {
  const [box, demo] = useDemo(SEND_AT + 20);
  const send = useRef<HTMLButtonElement>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [body, setBody] = useState<string | null>(null); // the visitor's own text, once they type
  const [attached, setAttached] = useState<boolean | null>(null);
  const [sent, setSent] = useState<boolean | null>(null);
  const [chosen, setChosen] = useState<number | null>(null); // the guide step the visitor is on
  const [tab, setTab] = useState<'guide' | 'example'>('guide');
  if (!who) return null;

  const hasProfile = attached ?? demo.tick >= ATTACH_AT;
  const gone = sent ?? demo.tick >= SEND_AT;
  const written = typed(LETTER, (demo.tick - BODY_AT) * SPEED, 0);
  const writing = Math.min(GUIDE.length - 1, written.split('\n\n').length - 1);
  const step = chosen ?? writing;
  const text = body ?? (hasProfile ? above(written, PROFILE_LINE) : written);
  // Attaching or adding a paper edits whatever is on the page
  const add = (line: string) => { if (!text.includes(line)) setBody(above(text, line)); };

  return (
    <Figure wide number={number} id="email-demo" title="Email drafts" box={box} demo={demo}
      onReplay={() => { setSubject(null); setBody(null); setAttached(null); setSent(null); setChosen(null); setTab('guide'); }}
      lead="Write cold emails in your own words, on an empty page with a writing guide and an example beside it. Your profile paper attaches with one tap. With a free account, their public address fills in when one is found, and you can copy the draft or open it in Gmail."
      note="This demo sends nothing and saves nothing."
    >
      <div className={styles.mail}>
        <div className={styles.composer} data-gone={gone || undefined} inert={gone}>
          {/* The email, on its page */}
          <div className={styles.sheet}>
            <p className={styles.field}><span className={styles.label}>To</span> {who.name} <span className={styles.meta}>Their public address fills in here. It isn’t shown on this page.</span></p>
            <label className={styles.label} htmlFor="demo-subject">Subject</label>
            <textarea id="demo-subject" name="demo-subject" className={styles.input} rows={2} autoComplete="off" value={subject ?? typed(SUBJECT, demo.tick, SUBJECT_AT)} onChange={(e) => setSubject(e.target.value)} />
            {/* An empty page; hidden copies of the letter and of what is typed keep its height steady,
                so nothing below moves when the visitor takes over midway */}
            <div className={styles.write}>
              <div aria-hidden="true">{above(LETTER, PROFILE_LINE)}</div>
              <div aria-hidden="true">{text}{'\u200b'}</div>
              <label htmlFor="demo-body" className="sr-only">Your message</label>
              <textarea id="demo-body" name="demo-body" autoComplete="off" value={text} placeholder="Write it in your own words…" onChange={(e) => setBody(e.target.value)} />
            </div>
            <button type="button" className={styles.chip} aria-pressed={hasProfile} onClick={() => { setAttached(true); add(PROFILE_LINE); }}>Attach my profile paper</button>
          </div>
          {/* The writing guide and the example */}
          <aside className={styles.guide} aria-label="Writing guide">
            <p className={styles.tags}>
              {(['guide', 'example'] as const).map((t) => <button key={t} type="button" className={styles.chip} aria-pressed={tab === t} onClick={() => setTab(t)}>{t === 'guide' ? 'Guide' : 'Example'}</button>)}
            </p>
            {tab === 'guide' ? (
              <>
                <ol className={styles.steps}>
                  {GUIDE.map((g, i) => (
                    <li key={g.title}>
                      <button type="button" className={styles.row} aria-expanded={i === step} onClick={() => setChosen(i)}>
                        {i + 1}. {g.title}
                        {i === step && <span className={styles.meta}>{g.tip}</span>}
                      </button>
                    </li>
                  ))}
                </ol>
                <p className={styles.label}>From their papers, tap to add:</p>
                <p className={styles.tags}>{who.papers.map((p) => <button key={p.title} type="button" className={styles.chip} onClick={() => add(`I read your paper “${p.title}” (${p.year}).`)}>{p.title} ({p.year})</button>)}</p>
              </>
            ) : (
              <div className={styles.example}>
                <p className={styles.meta}>An invented example. Read it for the shape, then write your own.</p>
                {EXAMPLE.map((line) => <p key={line}>{line}</p>)}
                <p>Thank you for your time,<br />Sam Rivera</p>
              </div>
            )}
          </aside>
          <div className={styles.foot}>
            <p className={styles.meta}>Tell a parent or teacher before you write. Bring one of them to any first call or meeting.</p>
            <button ref={send} type="button" className={styles.primary} onClick={() => setSent(true)}>Open in Gmail</button>
          </div>
        </div>
        {gone && (
          <div className={styles.sent} role="status">
            {/* Stays in view however tall the draft behind it is */}
            <div>
              <p className={styles.rowTitle}>Off it goes</p>
              <p className={styles.meta}>In Scholarly your draft opens in Gmail, and you press Send there.</p>
              {/* Keyboard focus follows the visitor here and back, instead of being lost with the draft */}
              <button type="button" className={styles.ghost} autoFocus={sent === true}
                onClick={() => { setSent(false); requestAnimationFrame(() => send.current?.focus({ preventScroll: true })); }}>Back to the draft</button>
            </div>
          </div>
        )}
      </div>
    </Figure>
  );
}
