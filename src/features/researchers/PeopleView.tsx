'use client';

// PeopleView: ranked list on the left, selected researcher's profile filling the rest of the panel.
import Profile from './Profile';
import ResearcherList, { type ListProps } from './ResearcherList';
import styles from './Researchers.module.css';

type Props = ListProps & { area: string; from: string; onOpenMap: (universityId: string) => void };

export default function PeopleView({ area, from, onOpenMap, ...list }: Props) {
  const selected = list.researchers.find((r) => r.id === list.selectedId) ?? list.researchers[0] ?? null;
  return (
    <div className={styles.people}>
      <ResearcherList {...list} selectedId={selected?.id ?? null} />
      <div className={styles.profileCol}>{selected && <Profile key={selected.id} researcher={selected} area={area} from={from} onOpenMap={onOpenMap} />}</div>
    </div>
  );
}
