// The logic behind both "where are you?" pickers: the browser's location, or a typed ZIP or city.
import { useEffect, useRef, useState } from 'react';
import { callApi, errorText } from './api';

export type LocationSource = { placeId: string } | { latitude: number; longitude: number };
export type Place = { id: string; label: string };

// `ignoreLate`: drop a location answer that arrives after the picker has gone.
export function useLocationSearch(onPick: (source: LocationSource) => void, { ignoreLate = false } = {}) {
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null); // location / place-search problems
  const shown = useRef(true);
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);

  const pick = (source: LocationSource) => { setError(null); setPlaces(null); onPick(source); };

  // Uses the browser's location; our server reduces it to a coarse place.
  const useMyLocation = () => {
    if (!navigator.geolocation) { setError('This browser cannot share its location. Type a ZIP or city instead.'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { if (shown.current || !ignoreLate) pick({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }); },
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
      const data = await callApi<{ results?: Place[] }>('/api/places', 'Could not search places.', { body: { q: query.trim() } });
      setPlaces(data.results ?? []);
    } catch (e) {
      setError(errorText(e, 'Could not search places.'));
    } finally { setSearching(false); }
  };

  return { query, setQuery, places, searching, error, useMyLocation, search, pick };
}
