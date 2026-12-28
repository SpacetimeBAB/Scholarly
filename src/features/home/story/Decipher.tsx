'use client';

// The story: a sample paper that starts as grey bars and deciphers a few words at a time as the visitor scrolls.
// It uses its own sample text, so nobody thinks scrolling unlocked the words on their own Home.
import { useEffect, useRef, useState } from 'react';
import { seeded } from '../random';
import { PAPER } from './saved';
import { useReducedMotion } from './useDemo';
import styles from './Story.module.css';

// What each batch of words stands for
const STEPS = [
  'At first, almost none of it makes sense.',
  'Search a topic, and a few words open up.',
  'Read a paper, and more follow.',
  'Email a researcher, and it starts to connect.',
  'Publish your own profile. Now you can read it.',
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
        <p className={styles.caption}>{STEPS[0]}</p>
        <Page sample={sample} stage={0} />
        <p className={styles.caption}>{STEPS[LAST]}</p>
        <Page sample={sample} stage={LAST} />
      </section>
    );
  }

  return (
    <section className={styles.story} aria-labelledby="story-title">
      <div className={styles.stage}>
        {heading}
        {/* The captions share one spot and cross-fade */}
        <div className={styles.captions}>
          {STEPS.map((step, i) => <p key={step} className={styles.caption} data-on={i === stage || undefined} aria-hidden={i !== stage}>{step}</p>)}
        </div>
        <Page sample={sample} stage={stage} />
        <ol className={styles.progress} aria-hidden="true">{STEPS.map((step, i) => <li key={step} data-on={i <= stage || undefined} />)}</ol>
      </div>
      <div ref={marks} className={styles.marks} aria-hidden="true">
        {STEPS.map((step, i) => <div key={step} data-stage={i} />)}
      </div>
    </section>
  );
}
