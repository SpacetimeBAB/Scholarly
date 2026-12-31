'use client';

// FoundResearcher: the full profile of someone picked from the name search, wherever in the world they are.
import { useEffect, useRef } from 'react';
import type { AuthorMatch } from '../../lib/recommendations/authors';
import { decodeGeohash, distanceInKilometers } from '../../lib/recommendations/geohash';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import Profile from './Profile';
import styles from './Researchers.module.css';
import { useResearcher } from './useResearcher';

type Props = {
  match: AuthorMatch;
  origin: string | null; // the student's coarse area (geohash), for the distance
  from: string; customSpot: boolean;
  mapped: Set<string>; // universities that have a pin on the map
  onOpenMap: (universityId: string) => void;
  onBack: () => void;
};

export default function FoundResearcher({ match, origin, from, customSpot, mapped, onOpenMap, onBack }: Props) {
  const { data: card, error, retry } = useResearcher(match.id); // where they work and what on
  const pane = useRef<HTMLDivElement>(null);

  useEffect(() => { pane.current?.focus({ preventScroll: true }); }, []);

  // Shapes the record like a ranked researcher, so the same profile draws it. The distance is worked out here.
  const place = card?.institution ?? null;
  const researcher: ResearcherSummary | null = card && {
    id: match.id,
    name: card.name,
    institution: { id: place?.id ?? '', name: place?.name ?? '', lat: place?.lat ?? NaN, lng: place?.lng ?? NaN },
    topics: card.topics,
    matchScore: 0,
    matchReasons: [],
    distanceKm: origin && place && place.lat !== null && place.lng !== null ? distanceInKilometers(decodeGeohash(origin), { latitude: place.lat, longitude: place.lng }) : null,
    recentWorks: 0,
    affiliationLastSeenYear: card.affiliationLastSeenYear,
  };

  return (
    <div ref={pane} tabIndex={-1} className={styles.found}>
      <p className={styles.backRow}><button type="button" className={styles.textLink} onClick={onBack}>← Back to researchers near you</button></p>
      {error && <p role="alert" className={`${styles.pad} ${styles.error}`}>{error} <button type="button" className={styles.linkButton} onClick={retry}>Try again</button></p>}
      {!error && !researcher && <ul className={`${styles.pad} ${styles.list}`} aria-busy="true" aria-label={`Loading ${match.name}`}>{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
      {researcher && (
        <div className={styles.profileCol}>
          <Profile researcher={researcher} area={null} from={from} customSpot={customSpot} onOpenMap={mapped.has(researcher.institution.id) ? onOpenMap : undefined} />
        </div>
      )}
    </div>
  );
}
