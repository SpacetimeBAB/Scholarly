'use client';

// ResearcherList: the left column shared by People and Map: the distance slider, the ranked rows and "Show more".
import type { ResearcherSummary } from '../../lib/recommendations/types';
import { MAX_MILES, MIN_MILES, PAGE_SIZE, miles } from './helpers';
import styles from './Researchers.module.css';

export type ListProps = {
  researchers: ResearcherSummary[];
  selectedId: string | null;
  onSelect: (researcher: ResearcherSummary) => void;
  radius: number;
  onRadius: (miles: number) => void;
  shown: number;
  onShowMore: () => void;
  refreshing: boolean;
  partial?: boolean; // some universities could not be loaded
  unverified?: boolean; // the current-affiliation check could not run
  error: string | null;
  onRetry: () => void;
};

export default function ResearcherList({ researchers, selectedId, onSelect, radius, onRadius, shown, onShowMore, refreshing, partial, unverified, error, onRetry, heading, onOpen }: ListProps & {
  heading?: React.ReactNode;
  onOpen?: (researcher: ResearcherSummary) => void; // Map view: go to this person's full profile
}) {
  return (
    <div className={styles.listCol}>
      <p className={styles.label}>{heading ?? 'Best match first, distance included'}</p>
      {/* Distance slider: how far from you to search */}
      <label className={styles.slider}>
        <span className={styles.sliderText}>Within {radius} miles</span>
        <input type="range" min={MIN_MILES} max={MAX_MILES} step={10} value={radius} onChange={(e) => onRadius(Number(e.target.value))} aria-valuetext={`${radius} miles`} />
      </label>
      {/* Says when the list is updating or incomplete */}
      <p className={styles.status} role="status">{refreshing ? 'Updating…' : [partial && 'Some universities could not be loaded.', unverified && 'Current affiliations could not be checked.'].filter(Boolean).join(' ')}</p>
      {!refreshing && (partial || unverified) && <button type="button" className={styles.linkButton} onClick={onRetry}>Try again</button>}
      {error && <p role="alert" className={styles.error}>{error} <button type="button" className={styles.linkButton} onClick={onRetry}>Try again</button></p>}
      {!error && !refreshing && !partial && !unverified && researchers.length === 0 && <p className={styles.muted}>No researchers within {radius} miles. Try a wider distance or a broader research area.</p>}
      <ul className={styles.list} aria-busy={refreshing}>
        {researchers.slice(0, shown).map((r) => {
          const d = miles(r.distanceKm);
          return (
            <li key={r.id}>
              <button type="button" className={styles.row_} aria-current={selectedId === r.id ? 'true' : undefined} onClick={() => onSelect(r)} onDoubleClick={onOpen && (() => onOpen(r))}>
                <span className={styles.rowName}>{r.name}</span>
                {d !== null && <span className={styles.distance}>{d} mi</span>}
                <span className={styles.rowUni}>{r.institution.name}</span>
              </button>
              {/* The keyboard and touch way to what double-click does */}
              {onOpen && selectedId === r.id && (
                <button type="button" className={styles.textLink} onClick={() => onOpen(r)} aria-label={`View ${r.name}'s profile`}>View profile →</button>
              )}
            </li>
          );
        })}
      </ul>
      {researchers.length > shown && (
        <button type="button" className={`${styles.secondary} ${styles.more}`} onClick={onShowMore}>Show {Math.min(PAGE_SIZE, researchers.length - shown)} more</button>
      )}
    </div>
  );
}
