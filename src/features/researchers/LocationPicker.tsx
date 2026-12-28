'use client';

// LocationPicker: asks where the student is (browser location or a typed ZIP/city) when no place is saved yet.
import { useState } from 'react';
import type { Source } from './useRanked';
import styles from './Researchers.module.css';

type Place = { id: string; label: string };

export default function LocationPicker({ busy, onPick }: { busy: boolean; onPick: (source: Source) => void }) {
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Uses the browser's location; the coordinates go to our server once and are reduced to a coarse place.
  const useMyLocation = () => {
    if (!navigator.geolocation) { setError('This browser cannot share its location. Type a ZIP or city instead.'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { setError(null); onPick({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }); },
      () => setError('Location was not shared. Type a ZIP or city instead.'),
      { maximumAge: 600_000, timeout: 15_000 },
    );
  };

  // Looks up places that match the typed ZIP or city.
  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true); setError(null);
    try {
      const response = await fetch('/api/places', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: query.trim() }) });
      const data = await response.json() as { results?: Place[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Could not search places.');
      setPlaces(data.results ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not search places.');
    } finally { setSearching(false); }
  };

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
        : <ul className={styles.places}>{places.slice(0, 6).map((p) => <li key={p.id}><button type="button" className={styles.place} onClick={() => { setPlaces(null); onPick({ placeId: p.id }); }}>{p.label}</button></li>)}</ul>)}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </div>
  );
}
