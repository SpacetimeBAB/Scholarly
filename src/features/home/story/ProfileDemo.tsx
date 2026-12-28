'use client';

// Figure 5 demo: a profile paper writes itself and is published. The visitor can put in their own name.
import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import Figure from './Figure';
import { typed, useDemo } from './useDemo';
import styles from './Story.module.css';

// The fly-away with the Earth: fetched only when someone presses Publish, to keep Home light
const PaperLaunch = dynamic(() => import('../../../ui/earth/PaperLaunch'), { ssr: false });

const ABSTRACT = 'I want to understand how gravitational waves show the way the universe is growing. So far I have built a small interferometer and worked through an introduction to the field.';
const SKILLS = ['Python', 'Data analysis', 'Optics'];

// When each part happens, in ticks
const ABSTRACT_AT = 10;
const SKILLS_AT = ABSTRACT_AT + ABSTRACT.length + 5;
const PUBLISH_AT = SKILLS_AT + 40;

export default function ProfileDemo({ number }: { number: number }) {
  const [box, demo] = useDemo(PUBLISH_AT + 20);
  const [name, setName] = useState('');
  const [launch, setLaunch] = useState<DOMRect | null>(null);
  const [published, setPublished] = useState<boolean | null>(null);
  const paper = useRef<HTMLDivElement>(null);
  const done = published ?? demo.tick >= PUBLISH_AT;
  const shownSkills = demo.auto ? Math.max(0, Math.floor((demo.tick - SKILLS_AT) / 10)) : SKILLS.length;

  const body = (
    <>
      <p className={styles.sheetTitle}>Aspiring Physics Researcher: {name || 'Your Name'}</p>
      <p className={styles.label}>Abstract</p>
      <p className={styles.reserve}>{demo.auto ? typed(ABSTRACT, demo.tick, ABSTRACT_AT) : ABSTRACT}</p>
      <p className={styles.tags}>{SKILLS.slice(0, shownSkills).map((s) => <span key={s} className={styles.chip}>{s}</span>)}</p>
    </>
  );

  return (
    <Figure number={number} id="profile-demo" title="Your profile paper" box={box} demo={demo} onReplay={() => setPublished(null)}
      lead="Write a research paper about you. Share your story, attach it to emails to professors, or post the link online to get noticed. You can take the LaTeX code with you."
      note="An example paper. Type your name to make it yours; nothing is saved."
    >
      <label className={styles.label} htmlFor="demo-name">Your name</label>
      <input id="demo-name" name="demo-name" className={styles.input} value={name} maxLength={40} autoComplete="off" placeholder="Type your name…" onChange={(e) => setName(e.target.value)} />
      <div className={styles.launchArea}>
        <div ref={paper} className={styles.sheet} data-fly={done && demo.auto && !demo.reduced ? true : undefined}>{body}</div>
        {done && <p className="sr-only" role="status">Published</p>}
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => { setLaunch(paper.current!.getBoundingClientRect()); }}>Publish</button>
        <span className={styles.chip}>PDF</span><span className={styles.chip}>LaTeX</span>
        {/* Stands for the real share button; there is no link to share in an example */}
        {done && <button type="button" className={`${styles.chip} ${styles.share}`} disabled>Share</button>}
      </div>
      {launch && <PaperLaunch from={launch} paper={<div className={styles.sheet}>{body}</div>} onDone={() => { setLaunch(null); setPublished(true); }} />}
    </Figure>
  );
}
