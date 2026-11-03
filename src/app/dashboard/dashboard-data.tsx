'use client';

import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import type { ResearcherSummary } from '../../lib/recommendations/types';

export type DashboardProfile = {
  name: string | null;
  active_interest_id: string | null;
  custom_interest: string | null;
  interestLabel: string;
  location_geohash: string | null;
  location_label: string | null;
  radius_km: number;
};

export type DashboardSummary = {
  savedPapers: Array<{ id: string; title: string; url: string }>;
  savedResearchers: Array<{ researcher_id: string; name: string; institution_name: string }>;
  recentSearches: Array<{ id: number; query: string; kind: 'paper' | 'topic' | 'researcher' }>;
};

type RecommendationsResponse = {
  recommendations?: ResearcherSummary[];
  location?: { geohash: string; label: string; source: string };
  error?: string;
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
    },
  },
});

async function fetchProfile(): Promise<DashboardProfile | null> {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('name, active_interest_id, custom_interest, location_geohash, location_label, radius_km')
    .eq('id', user.id)
    .single();
  if (error) throw error;
  let interestLabel = profile.custom_interest ?? 'Choose an interest';
  if (!profile.custom_interest && profile.active_interest_id) {
    const { data: interest } = await supabase
      .from('research_interests')
      .select('label')
      .eq('id', profile.active_interest_id)
      .maybeSingle();
    interestLabel = interest?.label ?? interestLabel;
  }
  return { ...profile, interestLabel, radius_km: profile.radius_km ?? 50 };
}

async function fetchSummary(): Promise<DashboardSummary> {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { savedPapers: [], savedResearchers: [], recentSearches: [] };
  const [{ data: papers }, { data: researchers }, { data: searches }] = await Promise.all([
    supabase.from('saved_papers').select('id, title, url').eq('user_id', user.id).order('created_at', { ascending: false }),
    supabase.from('saved_researchers').select('researcher_id, name, institution_name').eq('user_id', user.id).order('saved_at', { ascending: false }),
    supabase.from('recent_searches').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
  ]);
  return {
    savedPapers: papers ?? [],
    savedResearchers: researchers ?? [],
    recentSearches: (searches ?? []).map((search) => ({
      id: search.id,
      query: search.query,
      kind: ('kind' in search
        ? (search as { kind?: 'paper' | 'topic' | 'researcher' }).kind
        : undefined) ?? 'paper',
    })),
  };
}

async function fetchRecommendations(
  _interest: string,
  geohash: string,
  radiusKm: number,
  topic?: string | null,
): Promise<RecommendationsResponse> {
  const response = await fetch('/api/recommendations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ geohash, radiusKm, consent: true, ...(topic ? { topic } : {}) }),
  });
  const data = await response.json() as RecommendationsResponse;
  if (!response.ok) throw new Error(data.error ?? 'Unable to load researchers.');
  return data;
}

export function recommendationsKey(interest: string, geohash: string | null, radiusKm: number, topic: string | null = null) {
  return ['recs', interest, topic, geohash, radiusKm] as const;
}

export function useDashboardProfile() {
  return useQuery({ queryKey: ['profile'], queryFn: fetchProfile, refetchOnMount: 'always' });
}

export function useDashboardSummary() {
  return useQuery({ queryKey: ['dashboard-summary'], queryFn: fetchSummary });
}

export function useRecommendations(profile: DashboardProfile | null | undefined, topic: string | null = null) {
  const geohash = profile?.location_geohash ?? null;
  return useQuery({
    queryKey: recommendationsKey(profile?.interestLabel ?? '', geohash, profile?.radius_km ?? 50, topic),
    queryFn: () => fetchRecommendations(profile?.interestLabel ?? '', geohash as string, profile?.radius_km ?? 50, topic),
    enabled: Boolean(profile && geohash),
    placeholderData: (previous) => previous,
  });
}

export function useResearcherDetail(id: string | null) {
  return useQuery({
    queryKey: ['researcher-detail', id],
    queryFn: async () => {
      const response = await fetch(`/api/researchers/${encodeURIComponent(id as string)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Researcher details unavailable.');
      return data as { worksCount: number; citedByCount: number; hIndex: number | null };
    },
    enabled: Boolean(id),
  });
}

function AuthCacheReset() {
  const client = useQueryClient();
  useEffect(() => {
    const { data: subscription } = getSupabaseClient().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') client.clear();
    });
    return () => subscription.subscription.unsubscribe();
  }, [client]);
  return null;
}

export default function DashboardDataProvider({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={queryClient}><AuthCacheReset />{children}</QueryClientProvider>;
}
