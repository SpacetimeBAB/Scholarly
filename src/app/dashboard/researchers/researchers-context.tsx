'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  recommendationsKey,
  useDashboardProfile,
  useRecommendations,
  type DashboardProfile,
} from '../dashboard-data';
import type { ResearcherSummary } from '../../../lib/recommendations/types';
import { normalizeTopic } from '../../../lib/recommendations/matching';
import { decodeGeohash } from '../../../lib/recommendations/geohash';
import { currentUserId } from '../../../lib/data/library';
import { updateLocalState } from '../../../lib/local/store';

// Local-only mode: keep location/radius in the browser store (logged-in users are saved server-side by the API).
async function mirrorToLocal(change: { location?: { geohash: string; label: string } | null; radiusKm?: number }) {
  if (await currentUserId()) return;
  updateLocalState((state) => ({
    ...state,
    ...(change.location !== undefined ? { location: change.location } : {}),
    ...(change.radiusKm !== undefined ? { radiusKm: change.radiusKm } : {}),
  }));
}

type Location = { geohash: string; label: string; source: string };
type LocationCenter = { latitude: number; longitude: number };
type State = {
  activeInterest: string;
  searchTopic: string | null;
  origin: Location | null;
  originCenter: LocationCenter | null;
  radiusKm: number;
  recommendations: ResearcherSummary[];
  selectedResearcherId: string | null;
  selectedInstitutionId: string | null;
  savedOrigin: Location | null;
  hoveredResearcherId: string | null;
  mapViewport: { latitude: number; longitude: number } | null;
  loading: boolean;
  error: string;
  locationStatus: 'idle' | 'finding' | 'error';
  locationError: string;
};

const ResearchersContext = createContext<{
  state: State;
  setRadius: (radius: number) => void;
  setSelected: (id: string | null) => void;
  setInstitution: (id: string | null) => void;
  searchArea: (geohash: string) => void;
  backToSavedArea: () => void;
  setHovered: (id: string | null) => void;
  searchLocation: (placeId: string) => Promise<boolean>;
  useCurrentLocation: () => Promise<void>;
  removeLocation: () => Promise<void>;
  refresh: () => Promise<void>;
  setSearchTopic: (topic: string | null) => Promise<void>;
} | null>(null);

export function ResearchersProvider({ children, loadRecommendations = true }: { children: React.ReactNode; loadRecommendations?: boolean }) {
  const profileQuery = useDashboardProfile();
  const queryClient = useQueryClient();
  const [radiusOverride, setRadiusOverride] = useState<number | null>(null);
  const [selectedResearcherId, setSelectedResearcherId] = useState<string | null>(() => (
    typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('researcher')
  ));
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string | null>(null);
  const [temporaryOrigin, setTemporaryOrigin] = useState<Location | null>(null);
  const [hoveredResearcherId, setHoveredResearcherId] = useState<string | null>(null);
  const [requestError, setRequestError] = useState(false);
  const [locationStatus, setLocationStatus] = useState<'idle' | 'finding' | 'error'>('idle');
  const [locationError, setLocationError] = useState('');
  const lastLocationRequest = useRef<(() => Promise<unknown>) | null>(null);
  const [searchTopic, setSearchTopicState] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const topic = new URLSearchParams(window.location.search).get('topic');
    const normalized = topic ? normalizeTopic(topic) : '';
    return normalized.length >= 2 ? normalized : null;
  });
  const radiusTimer = useRef<number | null>(null);

  const radiusKm = radiusOverride ?? profileQuery.data?.radius_km ?? 50;
  const effectiveProfile = useMemo(() => profileQuery.data && temporaryOrigin
    ? { ...profileQuery.data, location_geohash: temporaryOrigin.geohash, location_label: temporaryOrigin.label }
    : profileQuery.data, [profileQuery.data, temporaryOrigin]);
  const recommendationsQuery = useRecommendations(effectiveProfile, searchTopic, loadRecommendations);

  const setSearchTopic = useCallback(async (topic: string | null) => {
    const normalized = topic ? normalizeTopic(topic) : null;
    setSearchTopicState(normalized && normalized.length >= 2 ? normalized : null);
    const url = new URL(window.location.href);
    if (normalized && normalized.length >= 2) url.searchParams.set('topic', normalized);
    else url.searchParams.delete('topic');
    window.history.replaceState({}, '', url);
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  }, [queryClient]);

  const setSelected = useCallback((id: string | null) => {
    setSelectedResearcherId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('researcher', id);
    else url.searchParams.delete('researcher');
    window.history.replaceState({}, '', url);
  }, []);

  const searchArea = useCallback((geohash: string) => {
    setTemporaryOrigin({ geohash, label: 'Custom spot (not saved)', source: 'session' });
    setSelectedInstitutionId(null);
  }, []);

  const backToSavedArea = useCallback(() => {
    setTemporaryOrigin(null);
    setSelectedInstitutionId(null);
    setSelected(null);
  }, [setSelected]);

  const setRadius = useCallback((radius: number) => {
    setRadiusOverride(radius);
    if (radiusTimer.current) window.clearTimeout(radiusTimer.current);
    radiusTimer.current = window.setTimeout(() => {
      queryClient.setQueryData<DashboardProfile | null>(['profile'], (profile) => profile && { ...profile, radius_km: radius });
      void mirrorToLocal({ radiusKm: radius });
    }, 400);
  }, [queryClient]);

  const updateLocation = useCallback((location: Location | null) => {
    queryClient.setQueryData<DashboardProfile | null>(['profile'], (profile) => profile && {
      ...profile,
      location_geohash: location?.geohash ?? null,
      location_label: location?.label ?? null,
    });
    void mirrorToLocal({ location: location ? { geohash: location.geohash, label: location.label } : null });
  }, [queryClient]);

  const postLocation = useCallback(async (body: Record<string, unknown>) => {
    const request = async () => {
      const response = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json() as { recommendations?: ResearcherSummary[]; location?: Location; error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Unable to load researchers.');
      if (data.location) {
        updateLocation(data.location);
        const profile = queryClient.getQueryData<DashboardProfile | null>(['profile']);
        if (profile) queryClient.setQueryData(recommendationsKey(profile.interestLabel, data.location.geohash, profile.radius_km), data);
      }
      setRequestError(false);
      return data;
    };
    lastLocationRequest.current = request;
    try {
      return await request();
    } catch (error) {
      setRequestError(true);
      throw error;
    }
  }, [queryClient, updateLocation]);

  const searchLocation = useCallback(async (placeId: string) => {
    try {
      await postLocation({ placeId, radiusKm, consent: true, persist: true });
      return true;
    } catch (error) {
      queryClient.setQueryData(['researchers-error'], error instanceof Error ? error.message : 'Unable to find that place.');
      return false;
    }
  }, [postLocation, queryClient, radiusKm]);

  const useCurrentLocation = useCallback(async () => {
    const userAgent = navigator.userAgent;
    if (/FBAN|FBAV|Instagram|Line\/|MicroMessenger|Twitter for iPhone/i.test(userAgent)) {
      setLocationStatus('error');
      setLocationError('Open this page in Safari or Chrome to use your location, or enter your city or ZIP.');
      return;
    }
    if (!navigator.geolocation) {
      setLocationStatus('error');
      setLocationError('Location is unavailable. Use City/ZIP instead.');
      return;
    }
    setLocationStatus('finding');
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        void postLocation({ latitude: coords.latitude, longitude: coords.longitude, radiusKm, consent: true, persist: true })
          .then(() => setLocationStatus('idle'))
          .catch(() => {
            setLocationStatus('error');
            setLocationError('Unable to use that location. Use City/ZIP instead.');
          });
      },
      (error) => {
        setLocationStatus('error');
        if (error.code === 1) {
          setLocationError('Location permission is blocked. On iPhone, open Settings → Privacy & Security → Location Services → Safari Websites. Use City/ZIP instead.');
        } else if (error.code === 2) {
          setLocationError('We could not determine your location. Use City/ZIP instead.');
        } else {
          setLocationError('Location timed out. Try again or use City/ZIP instead.');
        }
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 600_000 },
    );
  }, [postLocation, radiusKm]);

  const removeLocation = useCallback(async () => {
    if (!(await currentUserId())) { updateLocation(null); return; }
    const response = await fetch('/api/recommendations', { method: 'DELETE' });
    if (response.ok) updateLocation(null);
  }, [updateLocation]);

  const refresh = useCallback(async () => {
    setRequestError(false);
    if (lastLocationRequest.current) {
      await lastLocationRequest.current().catch(() => {
        setRequestError(true);
      });
      return;
    }
    await recommendationsQuery.refetch();
  }, [recommendationsQuery]);

  const state = useMemo<State>(() => ({
    activeInterest: profileQuery.data?.interestLabel ?? 'Choose an interest',
    searchTopic,
    origin: effectiveProfile?.location_geohash && effectiveProfile.location_label
      ? temporaryOrigin ?? { geohash: effectiveProfile.location_geohash, label: effectiveProfile.location_label, source: 'saved' }
      : null,
    originCenter: effectiveProfile?.location_geohash
      ? decodeGeohash(effectiveProfile.location_geohash)
      : null,
    radiusKm,
    recommendations: recommendationsQuery.data?.recommendations ?? [],
    selectedResearcherId,
    hoveredResearcherId,
    mapViewport: null,
    loading: profileQuery.isLoading || recommendationsQuery.isFetching,
    error: profileQuery.error ? 'Unable to load your research profile.' : (recommendationsQuery.error || requestError) ? 'Research data is busy right now. Try again in a moment.' : '',
    locationStatus,
    locationError,
    selectedInstitutionId,
    savedOrigin: profileQuery.data?.location_geohash && profileQuery.data.location_label
      ? { geohash: profileQuery.data.location_geohash, label: profileQuery.data.location_label, source: 'saved' }
      : null,
  }), [effectiveProfile, locationError, locationStatus, profileQuery.data, profileQuery.error, profileQuery.isLoading, radiusKm, recommendationsQuery.data, recommendationsQuery.error, recommendationsQuery.isFetching, requestError, selectedResearcherId, hoveredResearcherId, selectedInstitutionId, temporaryOrigin, searchTopic]);

  const value = useMemo(() => ({
    state,
    setRadius,
    setSelected,
    setInstitution: setSelectedInstitutionId,
    searchArea,
    backToSavedArea,
    setHovered: setHoveredResearcherId,
    searchLocation,
    useCurrentLocation,
    removeLocation,
    refresh,
    setSearchTopic,
  }), [state, setRadius, setSelected, searchArea, backToSavedArea, searchLocation, useCurrentLocation, removeLocation, refresh, setSearchTopic]);
  return <ResearchersContext.Provider value={value}>{children}</ResearchersContext.Provider>;
}

export function useResearchers() {
  const context = useContext(ResearchersContext);
  if (!context) throw new Error('useResearchers must be used within ResearchersProvider');
  return context;
}
