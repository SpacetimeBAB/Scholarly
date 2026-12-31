'use client';

// LocationPicker: asks where the student is (browser location or a typed ZIP/city) when no place is saved yet.
import { useLocationSearch, type LocationSource } from '../../lib/client/useLocationSearch';
import styles from './Researchers.module.css';

export default function LocationPicker({ busy, onPick }: { busy: boolean; onPick: (source: LocationSource) => void }) {
  const { query, setQuery, places, searching, error, useMyLocation, search, pick } = useLocationSearch(onPick);

  return (
    <div className={styles.locate}>
      <h2 className={styles.heading}>Where are you?</h2>
      <p className={styles.muted}>Researchers are ranked by how well they match your area and how close they are. Only a coarse area is kept, never your exact location.</p>
      <button type="button" className={styles.primary} onClick={useMyLocation} disabled={busy}>Use my location</button>
      <form onSubmit={search} className={styles.row}>
        <input className={styles.input} value={query} onChange={(e) => setQuery(e.target.value)} name="place" autoComplete="off" placeholder="ZIP or city…" aria-label="ZIP or city" maxLength={60} />
        <button type="submit" className={styles.secondary} disabled={searching || busy || query.trim().length < 2}>Find</button>
      </form>
      {places && (places.length === 0
        ? <p className={styles.muted}>No place matched.</p>
        : <ul className={styles.places}>{places.slice(0, 6).map((p) => <li key={p.id}><button type="button" className={styles.place} onClick={() => pick({ placeId: p.id })}>{p.label}</button></li>)}</ul>)}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </div>
  );
}
