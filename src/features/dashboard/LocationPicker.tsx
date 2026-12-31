'use client';

// LocationPicker: "Use my location", or type a ZIP or city and pick the match.
import { useLocationSearch, type LocationSource } from '../../lib/client/useLocationSearch';
import styles from './Dashboard.module.css';

export default function LocationPicker({ onPick, busy = false }: { onPick: (source: LocationSource) => void; busy?: boolean }) {
  // ignoreLate: the student may have said no thanks before the browser answered
  const { query, setQuery, places, searching, error, useMyLocation, search, pick } = useLocationSearch(onPick, { ignoreLate: true });

  return (
    <div className={styles.locate}>
      <p className={styles.meta}>Only a coarse area is kept, never your exact location.</p>
      <button type="button" className={styles.small} onClick={useMyLocation} disabled={busy}>Use my location</button>
      <form onSubmit={search} className={styles.row}>
        <input className={styles.keyInput} value={query} onChange={(e) => setQuery(e.target.value)} name="place" autoComplete="off" placeholder="ZIP or city…" aria-label="ZIP or city" maxLength={60} />
        <button type="submit" className={styles.small} disabled={busy || searching || query.trim().length < 2}>Find</button>
      </form>
      {places && (places.length === 0
        ? <p className={styles.empty}>No place matched.</p>
        : <ul className={styles.places}>{places.slice(0, 6).map((p) => <li key={p.id}><button type="button" className={styles.place} disabled={busy} onClick={() => pick({ placeId: p.id })}>{p.label}</button></li>)}</ul>)}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </div>
  );
}
