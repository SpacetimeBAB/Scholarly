'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { getSupabaseClient } from '../../../../lib/supabase/client';
import type { ResearcherSummary } from '../../../lib/recommendations/types';

type Location = { geohash: string; label: string; source: string };
type State = {
  activeInterest: string;
  origin: Location | null;
  radiusKm: number;
  recommendations: ResearcherSummary[];
  selectedResearcherId: string | null;
  hoveredResearcherId: string | null;
  mapViewport: { latitude: number; longitude: number } | null;
  loading: boolean;
  error: string;
};
type Action =
  | { type: 'profile'; interest: string; origin: Location | null; radiusKm: number }
  | { type: 'loading'; value: boolean }
  | { type: 'recommendations'; value: ResearcherSummary[]; origin?: Location }
  | { type: 'error'; value: string }
  | { type: 'radius'; value: number }
  | { type: 'select'; value: string | null }
  | { type: 'hover'; value: string | null };

const initialState: State = {
  activeInterest: 'Choose an interest',
  origin: null,
  radiusKm: 50,
  recommendations: [],
  selectedResearcherId: null,
  hoveredResearcherId: null,
  mapViewport: null,
  loading: false,
  error: '',
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'profile': return { ...state, activeInterest: action.interest, origin: action.origin, radiusKm: action.radiusKm };
    case 'loading': return { ...state, loading: action.value, error: action.value ? '' : state.error };
    case 'recommendations': return { ...state, recommendations: action.value, origin: action.origin ?? state.origin, loading: false };
    case 'error': return { ...state, error: action.value, loading: false };
    case 'radius': return { ...state, radiusKm: action.value };
    case 'select': return { ...state, selectedResearcherId: action.value };
    case 'hover': return { ...state, hoveredResearcherId: action.value };
  }
}

const ResearchersContext = createContext<{
  state: State;
  setRadius: (radius: number) => void;
  setSelected: (id: string | null) => void;
  setHovered: (id: string | null) => void;
  searchLocation: (placeId: string) => Promise<boolean>;
  useCurrentLocation: () => Promise<void>;
  removeLocation: () => Promise<void>;
  refresh: () => Promise<void>;
} | null>(null);

export function ResearchersProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const refresh = useCallback(async () => {
    if (!state.origin) return;
    dispatch({ type: 'loading', value: true });
    const response = await fetch('/api/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ geohash: state.origin.geohash, radiusKm: state.radiusKm, consent: true }),
    });
    const data = await response.json() as { recommendations?: ResearcherSummary[]; location?: Location; error?: string };
    if (!response.ok) dispatch({ type: 'error', value: data.error ?? 'Unable to load researchers.' });
    else dispatch({ type: 'recommendations', value: data.recommendations ?? [], origin: data.location });
  }, [state.origin, state.radiusKm]);

  useEffect(() => {
    async function loadProfile() {
      const supabase = getSupabaseClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: profile } = await supabase.from('profiles').select('active_interest_id, custom_interest, location_geohash, location_label, radius_km').eq('id', user.id).single();
      if (!profile) return;
      let interest = profile.custom_interest ?? 'Choose an interest';
      if (!profile.custom_interest && profile.active_interest_id) {
        const { data } = await supabase.from('research_interests').select('label').eq('id', profile.active_interest_id).maybeSingle();
        interest = data?.label ?? interest;
      }
      const origin = profile.location_geohash && profile.location_label
        ? { geohash: profile.location_geohash, label: profile.location_label, source: 'saved' }
        : null;
      dispatch({ type: 'profile', interest, origin, radiusKm: profile.radius_km ?? 50 });
    }
    void loadProfile();
  }, []);

  useEffect(() => { if (state.origin) void refresh(); }, [state.origin?.geohash]); // eslint-disable-line react-hooks/exhaustive-deps

  const searchLocation = useCallback(async (placeId: string) => {
    dispatch({ type: 'loading', value: true });
    const response = await fetch('/api/recommendations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ placeId, radiusKm: state.radiusKm, consent: true }) });
    const data = await response.json() as { recommendations?: ResearcherSummary[]; location?: Location; error?: string };
    if (!response.ok) {
      dispatch({ type: 'error', value: data.error ?? 'Unable to find that place.' });
      return false;
    }
    dispatch({ type: 'recommendations', value: data.recommendations ?? [], origin: data.location });
    return true;
  }, [state.radiusKm]);

  const useCurrentLocation = useCallback(async () => {
    dispatch({ type: 'loading', value: true });
    if (!navigator.geolocation) { dispatch({ type: 'error', value: 'Location is unavailable. Enter a city or ZIP code instead.' }); return; }
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const response = await fetch('/api/recommendations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude, radiusKm: state.radiusKm, consent: true }) });
      const data = await response.json() as { recommendations?: ResearcherSummary[]; location?: Location; error?: string };
      if (!response.ok) dispatch({ type: 'error', value: data.error ?? 'Unable to use your location.' });
      else dispatch({ type: 'recommendations', value: data.recommendations ?? [], origin: data.location });
    }, (error) => dispatch({ type: 'error', value: error.code === 1 ? 'Location access is blocked. Re-enable location permission in your browser settings, or enter a city or ZIP code.' : error.code === 2 ? "We couldn't determine your location. Enter a city or ZIP code instead." : 'Location took too long to respond. Try again or enter a city or ZIP code.' }));
  }, [state.radiusKm]);

  const removeLocation = useCallback(async () => {
    const response = await fetch('/api/recommendations', { method: 'DELETE' });
    if (response.ok) dispatch({ type: 'profile', interest: state.activeInterest, origin: null, radiusKm: state.radiusKm });
  }, [state.activeInterest, state.radiusKm]);

  const value = useMemo(() => ({
    state,
    setRadius: (radius: number) => dispatch({ type: 'radius', value: radius }),
    setSelected: (id: string | null) => dispatch({ type: 'select', value: id }),
    setHovered: (id: string | null) => dispatch({ type: 'hover', value: id }),
    searchLocation, useCurrentLocation, removeLocation, refresh,
  }), [state, searchLocation, useCurrentLocation, removeLocation, refresh]);
  return <ResearchersContext.Provider value={value}>{children}</ResearchersContext.Provider>;
}

export function useResearchers() {
  const context = useContext(ResearchersContext);
  if (!context) throw new Error('useResearchers must be used within ResearchersProvider');
  return context;
}
