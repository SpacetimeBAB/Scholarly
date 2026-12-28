'use client';

// LocationPicker: "Use my location", or type a ZIP or city and pick the match.
import { useEffect, useRef, useState } from 'react';
import type { Source } from './nearbyApi';
import styles from './Dashboard.module.css';

type Place = { id: string; label: string };

export default function LocationPicker({ onPick, busy = false }: { onPick: (source: Source) => void; busy?: boolean }) {
  const [error, setError] = useState<string | null>(null); // location / place-search problems
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  // The browser can answer the location prompt after this has gone (the student said no thanks): ignore it then.
  const shown = useRef(true);
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);

  const pick = (source: Source) => { setError(null); setPlaces(null); onPick(source); };

  // Uses the browser's location (it is rounded to a coarse area before anything is sent).
  const useMyLocation = () => {
    if (!navigator.geolocation) { setError('This browser cannot share its location. Type a ZIP or city instead.'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { if (shown.current) pick({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }); },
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
