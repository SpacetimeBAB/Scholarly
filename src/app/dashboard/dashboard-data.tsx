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
import type { Paper, PaperLinks } from '../../lib/papers/mapper';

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
  savedPaperCount: number;
  savedResearcherCount: number;
  recentSearches: Array<{ id: number; query: string; kind: 'paper' | 'topic' | 'researcher' }>;
};

export type SavedResearcher = { researcher_id: string; name: string; institution_name: string; saved_at?: string; researcher: ResearcherSummary | null; degraded?: boolean };
export type SavedPaper = { id: string; openalex_id: string; title: string; url: string; authors: string | null; publication_year: number | null; venue: string | null; links?: PaperLinks; abstract?: string; citedBy?: number; degraded?: boolean };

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
  if (!user) return { savedPaperCount: 0, savedResearcherCount: 0, recentSearches: [] };
  const [{ count: savedPaperCount }, { count: savedResearcherCount }, { data: searches }] = await Promise.all([
    supabase.from('saved_papers').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase.from('saved_researchers').select('researcher_id', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase.from('recent_searches').select('id, query, kind').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
  ]);
  return {
    savedPaperCount: savedPaperCount ?? 0,
    savedResearcherCount: savedResearcherCount ?? 0,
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
    body: JSON.stringify({ geohash, radiusKm, consent: true, persist: false, ...(topic ? { topic } : {}) }),
  });
  const data = await response.json() as RecommendationsResponse;
  if (!response.ok) throw new Error('Research data is temporarily unavailable.');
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

export function useSavedResearchers() {
  return useQuery({
    queryKey: ['saved-researchers'],
    queryFn: async (): Promise<SavedResearcher[]> => {
      const all: SavedResearcher[] = [];
      let cursor: string | null = null;
      do {
        const response = await fetch(`/api/saved-researchers${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
        const data = await response.json() as { researchers?: SavedResearcher[]; nextCursor?: string | null; error?: string };
        if (!response.ok) throw new Error(data.error ?? 'Unable to load saved researchers.');
        all.push(...(data.researchers ?? []));
        cursor = data.nextCursor ?? null;
      } while (cursor);
      return all;
    },
    staleTime: 30 * 60 * 1000,
  });
}

export function useSavedPapers() {
  return useQuery({
    queryKey: ['saved-papers'],
    queryFn: async (): Promise<SavedPaper[]> => {
      const supabase = getSupabaseClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data, error } = await supabase
        .from('saved_papers')
        .select('id, openalex_id, title, url, authors, publication_year, venue, links')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      const saved = data ?? [];
      const enriched: SavedPaper[] = [];
      for (let offset = 0; offset < saved.length; offset += 50) {
        const chunk = saved.slice(offset, offset + 50);
        const response = await fetch('/api/saved-papers/enrich', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: chunk.map((paper) => paper.openalex_id) }),
        });
        if (!response.ok) throw new Error('Saved paper details are temporarily unavailable.');
        const payload = await response.json() as { papers?: Paper[]; error?: string };
        const byId = new Map((payload.papers ?? []).map((paper) => [paper.id, paper]));
        enriched.push(...chunk.map((paper) => {
          const mapped = byId.get(paper.openalex_id.match(/(?:^|\/)(W\d+)$/i)?.[1]?.toUpperCase() ?? '');
          return mapped ? {
            ...paper,
            title: mapped.title,
            authors: mapped.authors,
            publication_year: mapped.year,
            venue: mapped.venue ?? paper.venue,
            links: mapped.links,
            abstract: mapped.abstract,
            citedBy: mapped.citedBy,
          } : { ...paper, degraded: true };
        }));
      }
      return enriched;
    },
    staleTime: 30 * 60 * 1000,
  });
}

export function useRecommendations(profile: DashboardProfile | null | undefined, topic: string | null = null, enabled = true) {
  const geohash = profile?.location_geohash ?? null;
  return useQuery({
    queryKey: recommendationsKey(profile?.interestLabel ?? '', geohash, profile?.radius_km ?? 50, topic),
    queryFn: () => fetchRecommendations(profile?.interestLabel ?? '', geohash as string, profile?.radius_km ?? 50, topic),
    enabled: enabled && Boolean(profile && geohash),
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
