'use client';

import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import type { Paper, PaperLinks } from '../../lib/papers/mapper';
import { getLocalSnapshot, subscribeLocal } from '../../lib/local/store';
import { migrateLocalToAccount } from '../../lib/data/sync';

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
export type SavedPaper = { id: string; openalex_id: string; title: string; url: string; authors: string | null; publication_year: number | null; venue: string | null; links?: PaperLinks; abstract?: string; citedBy?: number; degraded?: boolean; enrichmentAttempted?: boolean };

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

// Local-only mode: build the dashboard profile from this browser's saved interest, location and radius.
function localProfile(): DashboardProfile {
  const local = getLocalSnapshot();
  return {
    name: null,
    active_interest_id: null,
    custom_interest: local.activeArea,
    interestLabel: local.activeArea ?? 'Choose an interest',
    location_geohash: local.location?.geohash ?? null,
    location_label: local.location?.label ?? null,
    radius_km: local.radiusKm,
  };
}

async function fetchProfile(): Promise<DashboardProfile | null> {
  const supabase = getSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return localProfile();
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
  if (!user) {
    const local = getLocalSnapshot();
    return { savedPaperCount: local.savedPapers.length, savedResearcherCount: local.savedResearchers.length, recentSearches: local.recentSearches };
  }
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

// Logged-out callers have no server profile, so their interest travels as the topic.
function localTopic(interest: string): string | null {
  const local = getLocalSnapshot().activeArea;
  return local && interest === local ? local : null;
}

async function fetchRecommendations(
  interest: string,
  geohash: string,
  radiusKm: number,
  topic?: string | null,
): Promise<RecommendationsResponse> {
  const response = await fetch('/api/recommendations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ geohash, radiusKm, consent: true, persist: false, ...(topic ?? localTopic(interest) ? { topic: topic ?? localTopic(interest) } : {}) }),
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
      const { data: { user } } = await getSupabaseClient().auth.getUser();
      if (!user) {
        return getLocalSnapshot().savedResearchers.map((item) => ({ researcher_id: item.researcher_id, name: item.name, institution_name: item.institution_name, saved_at: item.savedAt, researcher: null }));
      }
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
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['saved-papers'],
    queryFn: async (): Promise<SavedPaper[]> => {
      const supabase = getSupabaseClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return getLocalSnapshot().savedPapers.map((paper) => ({ id: paper.openalex_id, openalex_id: paper.openalex_id, title: paper.title, url: paper.url, authors: paper.authors, publication_year: paper.publication_year, venue: paper.venue }));
      }
      const { data, error } = await supabase
        .from('saved_papers')
        .select('id, openalex_id, title, url, authors, publication_year, venue, links')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as SavedPaper[];
    },
    staleTime: 30 * 60 * 1000,
    refetchOnMount: false,
  });
  const [failedChunks, setFailedChunks] = useState<string[][]>([]);
  const [enrichingIds, setEnrichingIds] = useState<string[]>([]);
  const processedKey = useRef('');

  const enrichChunks = useCallback(async (chunks: string[][]) => {
    if (!chunks.length) return;
    const ids = chunks.flat();
    setEnrichingIds((current) => [...new Set([...current, ...ids])]);
    const failed: string[][] = [];
    for (let offset = 0; offset < chunks.length; offset += 3) {
      const outcomes = await Promise.all(chunks.slice(offset, offset + 3).map(async (chunk) => {
        let response: Response | null = null;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const controller = new AbortController();
          const timeout = window.setTimeout(() => controller.abort(), 10_000);
          try {
            response = await fetch('/api/saved-papers/enrich', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ids: chunk }),
              signal: controller.signal,
            });
            if (response.ok || (response.status < 500 && response.status !== 408)) break;
          } catch (error) {
            if ((error as Error).name !== 'AbortError') break;
          } finally {
            window.clearTimeout(timeout);
          }
        }
        if (!response?.ok) return { chunk, success: false };
        try {
          const payload = await response.json() as { results?: Paper[]; papers?: Paper[] };
          const byId = new Map((payload.results ?? payload.papers ?? []).map((paper) => [paper.id, paper]));
          queryClient.setQueryData<SavedPaper[]>(['saved-papers'], (current) => (current ?? []).map((paper) => {
            const normalizedId = paper.openalex_id.match(/(?:^|\/)(W\d+)$/i)?.[1]?.toUpperCase() ?? '';
            const mapped = byId.get(normalizedId);
            return mapped ? {
              ...paper,
              title: mapped.title,
              authors: mapped.authors,
              publication_year: mapped.year,
              venue: mapped.venue ?? paper.venue,
              links: mapped.links,
              abstract: mapped.abstract,
              citedBy: mapped.citedBy,
              degraded: false,
            } : byId.has(normalizedId) ? { ...paper, degraded: true } : paper;
          }));
          return { chunk, success: true };
        } catch {
          return { chunk, success: false };
        }
      }));
      failed.push(...outcomes.filter((outcome) => !outcome.success).map((outcome) => outcome.chunk));
      setEnrichingIds((current) => current.filter((id) => !outcomes.flatMap((outcome) => outcome.chunk).includes(id)));
    }
    setFailedChunks(failed);
  }, [queryClient]);

  useEffect(() => {
    if (!query.data) return;
    const key = query.data.map((paper) => paper.id).join(',');
    if (processedKey.current === key) return;
    processedKey.current = key;
    const validPapers = query.data.filter((paper) => Boolean(paper.openalex_id.match(/(?:^|\/)(W\d+)$/i)));
    if (validPapers.length && validPapers.every((paper) => paper.enrichmentAttempted)) return;
    const chunks: string[][] = [];
    for (let offset = 0; offset < query.data.length; offset += 20) {
      const ids = query.data.slice(offset, offset + 20)
        .map((paper) => paper.openalex_id.match(/(?:^|\/)(W\d+)$/i)?.[1]?.toUpperCase())
        .filter((id): id is string => Boolean(id));
      if (ids.length) chunks.push(ids);
    }
    const valid = new Set(chunks.flat());
    queryClient.setQueryData<SavedPaper[]>(['saved-papers'], (current) => current?.map((paper) => {
      const normalized = paper.openalex_id.match(/(?:^|\/)(W\d+)$/i)?.[1]?.toUpperCase() ?? '';
      return valid.has(normalized) ? { ...paper, enrichmentAttempted: true } : { ...paper, degraded: true };
    }));
    queueMicrotask(() => void enrichChunks(chunks));
  }, [enrichChunks, query.data, queryClient]);

  const retryEnrichment = useCallback(() => {
    const retry = failedChunks;
    setFailedChunks([]);
    void enrichChunks(retry);
  }, [enrichChunks, failedChunks]);
  return { ...query, enrichmentFailed: failedChunks.length > 0, retryEnrichment, enrichingIds };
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

// Most-cited ("foundational") papers for a research area; shared by the dashboard and the Papers page.
export function useFoundationalPapers(interest: string | null) {
  return useQuery({
    queryKey: ['foundational', interest],
    enabled: Boolean(interest),
    staleTime: 24 * 60 * 60 * 1000,
    queryFn: async (): Promise<Paper[]> => {
      const response = await fetch(`/api/papers/foundational?interest=${encodeURIComponent(interest as string)}`);
      const data = await response.json() as { results?: Paper[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Unable to load recommendations.');
      return data.results ?? [];
    },
  });
}

export type ResearcherDetailData = {
  worksCount: number;
  citedByCount: number;
  hIndex: number | null;
  recentPublications?: Array<{ id: string; title: string; year: number | null; venue?: string; citedBy: number }>;
  topPublications?: Array<{ id: string; title: string; year: number | null; venue?: string; citedBy: number }>;
};

export function useResearcherDetail(id: string | null) {
  return useQuery({
    queryKey: ['researcher-detail', id],
    queryFn: async () => {
      const response = await fetch(`/api/researchers/${encodeURIComponent(id as string)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Researcher details unavailable.');
      return data as ResearcherDetailData;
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
    // Signed in with leftover local-only data (saved while logged out)? Copy it to the account, then refresh views.
    const local = getLocalSnapshot();
    if (local.savedPapers.length || local.savedResearchers.length || local.activeArea || local.location) {
      void migrateLocalToAccount().then((result) => {
        if (result.errors.length) console.error('Scholarly: could not sync local data to your account', result.errors);
        else void client.invalidateQueries();
      });
    }
    // Local-only mode: refresh cached views whenever the browser store changes.
    const stopLocal = subscribeLocal(() => {
      void client.invalidateQueries({ queryKey: ['profile'] });
      void client.invalidateQueries({ queryKey: ['dashboard-summary'] });
      void client.invalidateQueries({ queryKey: ['saved-researchers'] });
      void client.invalidateQueries({ queryKey: ['saved-papers'] });
    });
    return () => { subscription.subscription.unsubscribe(); stopLocal(); };
  }, [client]);
  return null;
}

export default function DashboardDataProvider({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={queryClient}><AuthCacheReset />{children}</QueryClientProvider>;
}
