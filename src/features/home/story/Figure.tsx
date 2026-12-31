// One feature on Home, laid out like a figure in a paper: what it does on one side, a live demo on the other.
import type { ReactNode, RefObject } from 'react';
import type { useDemo } from './useDemo';
import { useReveal } from './useReveal';
import styles from './Story.module.css';

export default function Figure({ number, id, title, lead, note, box, demo, onReplay, wide, children }: {
  number: number; id: string; title: string; lead: string; note?: ReactNode;
  box: RefObject<HTMLDivElement | null>; demo: ReturnType<typeof useDemo>[1]; onReplay?: () => void;
  wide?: boolean; // words above a full-width demo, for one that needs the room
  children: ReactNode;
}) {
  // A click, tap, key press or focus inside the demo hands control to the visitor.
  // A finger swiping past to scroll is none of those, so it leaves the demo playing.
  const take = () => { if (demo.auto) demo.takeOver(); };
  const section = useReveal<HTMLElement>();
  return (
    <section ref={section} className={`${styles.figure} ${wide ? styles.wide : number % 2 ? '' : styles.flip}`} aria-labelledby={id}>
      <div className={styles.copy}>
        <p className={styles.number}>Figure {number}</p>
        <h2 id={id} className={styles.title}>{title}</h2>
        <p className={styles.lead}>{lead}</p>
        {note && <p className={styles.note}>{note}</p>}
      </div>
      <div className={styles.side}>
        <div ref={box} className={styles.demo} onPointerDownCapture={(e) => { if (e.pointerType === 'mouse') take(); }} onClickCapture={take} onKeyDownCapture={take} onFocusCapture={take}>
          {children}
        </div>
        {!demo.reduced && (
          <button type="button" className={styles.control} onClick={() => { if (demo.running) demo.takeOver(); else { onReplay?.(); demo.replay(); } }}>
            {demo.running ? 'Stop' : 'Replay'}
          </button>
        )}
      </div>
    </section>
  );
}
