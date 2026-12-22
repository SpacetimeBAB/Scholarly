'use client';

// PeopleView: ranked list on the left, selected researcher's profile filling the rest of the panel.
import { useEffect, useRef } from 'react';
import Profile from './Profile';
import ResearcherList, { type ListProps } from './ResearcherList';
import styles from './Researchers.module.css';

type Props = ListProps & {
  area: string; from: string; customSpot: boolean;
  reveal: boolean; // arrived from the map: move to the profile
  onOpenMap: (universityId: string) => void;
};

export default function PeopleView({ area, from, customSpot, reveal, onOpenMap, ...list }: Props) {
  const selected = list.researchers.find((r) => r.id === list.selectedId) ?? list.researchers[0] ?? null;
  const pane = useRef<HTMLDivElement>(null);

  // Moves focus to the profile (and scrolls to it where it sits under the list).
  useEffect(() => {
    if (!reveal) return;
    pane.current?.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 820px)').matches) pane.current?.scrollIntoView({ block: 'start' });
  }, [reveal]);

  return (
    <div className={styles.people}>
      <ResearcherList {...list} selectedId={selected?.id ?? null} />
      <div className={styles.profileCol} ref={pane} tabIndex={-1}>{selected && <Profile key={selected.id} researcher={selected} area={area} from={from} customSpot={customSpot} onOpenMap={onOpenMap} />}</div>
    </div>
  );
}
