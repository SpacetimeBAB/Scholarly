'use client';

// The story: a sample paper that starts as grey bars and deciphers a few words at a time as the visitor scrolls.
// It uses its own sample text, so nobody thinks scrolling unlocked the words on their own Home.
import { useEffect, useRef, useState } from 'react';
import { seeded } from '../random';
import { PAPER } from './saved';
import { useReducedMotion } from './useDemo';
import styles from './Story.module.css';

// What each batch of words stands for: habits of real research, one after another
const STEPS = [
  'You open your first paper. Almost none of it makes sense yet.',
  'You follow its references, and a few ideas start to open up.',
  'You keep up with new work in the field, and the same words keep coming back.',
  'You email a researcher with a question, and it starts to connect.',
  'You go to a conference and present your own work. Now you’re a scholar.',
];
const LAST = STEPS.length - 1;

export type Sample = { title: string; text: string; credit: string; creditUrl?: string };

export const SAMPLE: Sample = {
  title: PAPER.title,
  text: PAPER.abstract,
  credit: `${PAPER.authors} (${PAPER.year}), ${PAPER.license}`,
  creditUrl: PAPER.url,
};

// Gives every word the step at which it deciphers; the same on every visit
function words(text: string, seed: number) {
  const random = seeded(seed);
  return text.split(' ').map((word) => ({ word, at: 1 + Math.floor(random() * LAST) }));
}

function Page({ sample, stage }: { sample: Sample; stage: number }) {
  const line = (text: string, seed: number) => words(text, seed).map(({ word, at }, i) => (
    <span key={i} className={styles.word} data-on={stage >= at || undefined} style={{ transitionDelay: `${(i % 9) * 30}ms` }}>
      <span>{word}</span>
    </span>
  ));
  return (
    <div className={styles.page}>
      <p className={styles.pageTitle} aria-hidden="true">{line(sample.title, 7)}</p>
      <p className={styles.pageText} aria-hidden="true">{line(sample.text, 11)}</p>
      <p className="sr-only">{sample.title}. {sample.text}</p>
      <p className={styles.credit}>
        {sample.creditUrl ? <a href={sample.creditUrl} target="_blank" rel="noopener noreferrer">{sample.credit}</a> : sample.credit}
      </p>
    </div>
  );
}

export default function Decipher({ sample = SAMPLE }: { sample?: Sample }) {
  const [stage, setStage] = useState(0);
  const marks = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  // Scrolls normally: each invisible marker that crosses the middle of the screen sets the stage
  useEffect(() => {
    if (reduced) return;
    const watcher = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setStage(Number((e.target as HTMLElement).dataset.stage)); }),
      { rootMargin: '-50% 0px -50% 0px' },
    );
    marks.current!.querySelectorAll('[data-stage]').forEach((mark) => watcher.observe(mark));
    return () => watcher.disconnect();
  }, [reduced]);

  const heading = <h2 id="story-title" className={styles.storyTitle}>This is how reading scientific papers can feel to students</h2>;

  // Less motion: the grey page and the readable page, one after the other
  if (reduced) {
    return (
      <section className={styles.still} aria-labelledby="story-title">
        {heading}
        {[0, LAST].map((at) => (
          <div key={at} className={styles.split}>
            <p className={styles.caption}>{STEPS[at]}</p>
            <Page sample={sample} stage={at} />
          </div>
        ))}
      </section>
    );
  }

  return (
    <section className={styles.story} aria-labelledby="story-title">
      <div className={styles.stage}>
        {heading}
        <div className={styles.split}>
          {/* What is happening: the progress bars, then captions that share one spot and cross-fade.
              Screen readers get all of them, without having to scroll for each one. */}
          <div className={styles.telling}>
            <ol className={styles.progress} aria-hidden="true">{STEPS.map((step, i) => <li key={step} data-on={i <= stage || undefined} />)}</ol>
            <div className={styles.captions}>
              {STEPS.map((step, i) => <p key={step} className={styles.caption} data-on={i === stage || undefined}>{step}</p>)}
            </div>
          </div>
          <Page sample={sample} stage={stage} />
        </div>
        {/* Tells a first-time visitor to scroll, and goes once they have */}
        <p className={styles.cue} data-gone={stage > 0 || undefined} aria-hidden={stage > 0}>Scroll <span aria-hidden="true">↓</span></p>
      </div>
      <div ref={marks} className={styles.marks} aria-hidden="true">
        {STEPS.map((step, i) => <div key={step} data-stage={i} />)}
      </div>
    </section>
  );
}
