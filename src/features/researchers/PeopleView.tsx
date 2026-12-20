'use client';

// PeopleView: ranked list on the left, selected researcher's profile on the right (one panel split by a hairline).
import type { ResearcherSummary } from '../../lib/recommendations/types';
import Profile from './Profile';
import { miles } from './helpers';
import styles from './Researchers.module.css';

export default function PeopleView({ researchers, selectedId, onSelect }: { researchers: ResearcherSummary[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const selected = researchers.find((r) => r.id === selectedId) ?? researchers[0] ?? null;
  return (
    <div className={styles.people}>
      <div className={styles.listCol}>
        <p className={styles.label}>Best match first, distance included</p>
        <ul className={styles.list}>
          {researchers.map((r) => {
            const d = miles(r.distanceKm);
            return (
              <li key={r.id}>
                <button type="button" className={styles.row_} aria-current={selected?.id === r.id ? 'true' : undefined} onClick={() => onSelect(r.id)}>
                  <span className={styles.rowName}>{r.name}</span>
                  {d !== null && <span className={styles.distance}>{d} mi</span>}
                  <span className={styles.rowUni}>{r.institution.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className={styles.profileCol}>{selected && <Profile key={selected.id} researcher={selected} />}</div>
    </div>
  );
}
