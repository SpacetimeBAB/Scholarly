// PaperCard: one paper on a shelf, previewed as a small page made from its real title and abstract.
import Link from 'next/link';
import { createContext, useContext, type MouseEvent } from 'react';
import type { Paper } from '../../lib/papers/mapper';
import styles from './Papers.module.css';

export const paperHref = (paper: { id: string; title: string }) => `/papers?id=${paper.id}&q=${encodeURIComponent(paper.title.slice(0, 200))}`;

// Set by the Papers screen so a cover can open in place; elsewhere the card is an ordinary link
export const OpenPaper = createContext<((href: string, cover: HTMLElement) => void) | null>(null);

export default function PaperCard({ paper, why }: { paper: Paper; why?: string }) {
  const open = useContext(OpenPaper);
  const openHere = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!open || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab and the like still work
    e.preventDefault();
    open(paperHref(paper), e.currentTarget.querySelector<HTMLElement>(`.${styles.thumb}`)!);
  };

  return (
    <li>
      <Link href={paperHref(paper)} className={styles.card} onClick={openHere}>
        {/* The page preview */}
        <span className={styles.thumb} aria-hidden="true">
          <span className={styles.thumbTitle}>{paper.title}</span>
          <span className={styles.thumbAuthors}>{paper.authors}</span>
          <span className={styles.thumbText}>{paper.abstract}</span>
        </span>
        <span className={styles.cardTitle}>{paper.title}</span>
        <span className={styles.cardMeta}>{[paper.authors, paper.year, paper.venue].filter(Boolean).join(' · ')}</span>
        {why && <span className={styles.cardWhy}>{why}</span>}
      </Link>
    </li>
  );
}
