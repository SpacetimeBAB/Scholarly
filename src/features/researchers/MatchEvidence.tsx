'use client';

// MatchEvidence: "Why this matches <area>". Shows the proof instead of a written summary: one tile per recent paper,
// filled when that paper's title or topic tags name the area. Pointing at a tile lights up the paper in the list.
import type { Publication } from './helpers';
import styles from './Researchers.module.css';

export default function MatchEvidence({ area, papers, matches, found, onPoint }: {
  area: string; papers: Publication[]; matches: string[]; found: number; onPoint: (ids: string[]) => void;
}) {
  // Nothing real to show: leave the card out.
  if (matches.length === 0 && found === 0) return null;
  const clear = () => onPoint([]);
  return (
    <section className={styles.evidence} aria-labelledby="match-title">
      <h3 id="match-title" className={styles.sub}>Why this matches {area}</h3>
      {matches.length > 0 && (
        <div onMouseLeave={clear} onBlur={clear}>
          <p className={styles.score} onMouseEnter={() => onPoint(matches)}>
            <b>{matches.length} of {papers.length}</b>
            <span>recent papers are about {area}, going by their titles and topic tags</span>
          </p>
          <ul className={styles.tiles}>
            {papers.map((p) => (
              <li key={p.id}>
                <button type="button" className={`${styles.tile} ${matches.includes(p.id) ? styles.tileOn : ''}`}
                  aria-label={`${matches.includes(p.id) ? 'Matching' : 'Other'} paper: ${p.title}`}
                  onMouseEnter={() => onPoint([p.id])} onFocus={() => onPoint([p.id])} onClick={() => onPoint([p.id])} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {found > 0 && <p className={styles.meta}>Your search found {found} {found === 1 ? 'paper' : 'papers'} from the last 5 years on this area.</p>}
    </section>
  );
}
