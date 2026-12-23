// PaperCard: one paper on a shelf, previewed as a small page made from its real title and abstract.
import Link from 'next/link';
import type { Paper } from '../../lib/papers/mapper';
import styles from './Papers.module.css';

export const paperHref = (paper: { id: string; title: string }) => `/papers?id=${paper.id}&q=${encodeURIComponent(paper.title.slice(0, 200))}`;

export default function PaperCard({ paper, why }: { paper: Paper; why?: string }) {
  return (
    <li>
      <Link href={paperHref(paper)} className={styles.card}>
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
