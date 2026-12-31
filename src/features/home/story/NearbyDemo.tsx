'use client';

// Figure 1 demo: saved grants near Miami. It opens them one by one until the visitor picks one.
import { useState } from 'react';
import Figure from './Figure';
import { SAVED_ON, grants } from './saved';
import { useDemo } from './useDemo';
import styles from './Story.module.css';

const HOLD = 55; // ticks each grant stays open

export default function NearbyDemo({ number }: { number: number }) {
  const [box, demo] = useDemo(HOLD * grants.length);
  const [picked, setPicked] = useState<number | null>(null);
  const open = picked ?? Math.min(grants.length - 1, Math.floor(demo.tick / HOLD));
  const grant = grants[open];
  if (!grant) return null;
  return (
    <Figure number={number} id="nearby-demo" title="Nearby research" box={box} demo={demo} onReplay={() => setPicked(null)}
      lead="Find active research happening near you. Open a real grant to read what it is about and who is working on it."
      note={<>Saved examples, {SAVED_ON}: the demos below use real gravitational-wave work, with grants from NSF. Researchers can ask to be removed at help@bescholarly.org.</>}
    >
      <ul className={styles.rows}>
        {grants.map((g, i) => (
          <li key={g.id}>
            <button type="button" className={styles.row} aria-pressed={i === open} onClick={() => setPicked(i)}>
              <span className={styles.rowTitle}>{g.title}</span>
              <span className={styles.meta}>{g.university} · Dr.&nbsp;{g.lead} · {g.miles}&nbsp;mi</span>
            </button>
          </li>
        ))}
      </ul>
      <div key={grant.id} className={styles.detail}>
        <p className={styles.label}>What it is about</p>
        <p>{grant.summary}</p>
        <p className={styles.label}>Who is working on it</p>
        <p><span className={styles.chip}>Dr.&nbsp;{grant.lead} · Lead</span></p>
        <p className={styles.meta}>{grant.university} · Funded until {grant.ends}</p>
      </div>
    </Figure>
  );
}
