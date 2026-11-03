'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import styles from './dashboard.module.css';

const DEBOUNCE_DELAY = 600;

type SearchResult = {
  id: string;
  display_name: string;
  publication_year: number | null;
  type_display: string;
  type: string;
  primary_location?: { source?: { display_name: string }; landing_page_url?: string };
  host_venue?: { display_name: string };
  authorships?: Array<{ author?: { display_name: string } }>;
  ids?: { openalex: string };
};

type SavedPaper = {
  id: string;
  openalex_id: string;
  title: string;
  url: string;
  authors: string | null;
  publication_year: number | null;
  venue: string | null;
};

const escapeHtml = (value = '') => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character] ?? character));

export default function PaperSearch() {
  const [query, setQuery] = useState(() => typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('q')?.trim().slice(0, 100) ?? '');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [saved, setSaved] = useState<Map<string, SavedPaper>>(new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controller = useRef<AbortController | null>(null);
  const requestId = useRef(0);
  const queryClient = useQueryClient();

  useEffect(() => {
    const supabase = getSupabaseClient();
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await supabase.from('saved_papers').select('id, openalex_id, title, url, authors, publication_year, venue').eq('user_id', user.id).order('created_at', { ascending: false });
      setSaved(new Map((data ?? []).map((paper) => [paper.openalex_id, paper])));
    });
  }, []);

  const search = useCallback(async (value: string) => {
    if (value.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    controller.current?.abort();
    controller.current = new AbortController();
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/openalex?search=${encodeURIComponent(value)}`, { signal: controller.current.signal });
      if (!response.ok) throw new Error('Search failed');
      const data = await response.json();
      if (currentRequest === requestId.current) setResults(data.results ?? []);
      const supabase = getSupabaseClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { error: recentSearchError } = await supabase.from('recent_searches').upsert({ user_id: user.id, kind: 'paper', query: value.slice(0, 100), created_at: new Date().toISOString() }, { onConflict: 'user_id,kind,query' });
        if (recentSearchError) setError('Unable to save this search.');
        else await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      }
    } catch (caught) {
      if ((caught as Error).name !== 'AbortError') setError('Unable to search papers right now.');
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [queryClient]);

  useEffect(() => {
    const initialQuery = new URLSearchParams(window.location.search).get('q')?.trim() ?? '';
    if (initialQuery.length >= 2 && initialQuery.length <= 100) {
      timer.current = setTimeout(() => void search(initialQuery), DEBOUNCE_DELAY);
    }
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [search]);

  function updateQuery(value: string) {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    if (!value.trim()) {
      setResults([]);
      return;
    }

    timer.current = setTimeout(() => void search(value.trim()), DEBOUNCE_DELAY);
  }

  async function toggleSaved(item: SearchResult, paper: { id: string; title: string; url: string; authors: string; year: number | null; venue: string }) {
    const supabase = getSupabaseClient();
    const existing = saved.get(item.id);
    if (existing) {
      setSaved((current) => { const next = new Map(current); next.delete(item.id); return next; });
      const { error: deleteError } = await supabase.from('saved_papers').delete().eq('id', existing.id);
      if (deleteError) {
        setSaved((current) => new Map(current).set(item.id, existing));
        setError('Unable to remove this paper.');
      }
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const pending: SavedPaper = { id: `pending-${item.id}`, openalex_id: paper.id, title: paper.title, url: paper.url, authors: paper.authors, publication_year: paper.year, venue: paper.venue };
    setSaved((current) => new Map(current).set(item.id, pending));
    const { data, error: insertError } = await supabase.from('saved_papers').insert({ user_id: user.id, openalex_id: paper.id, title: paper.title, url: paper.url, authors: paper.authors, publication_year: paper.year, venue: paper.venue }).select('id, openalex_id, title, url, authors, publication_year, venue').single();
    if (insertError || !data) {
      setSaved((current) => { const next = new Map(current); next.delete(item.id); return next; });
      setError('Unable to save this paper.');
      return;
    }
    setSaved((current) => new Map(current).set(item.id, data));
  }

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); controller.current?.abort(); }, []);

  return (
    <section className={styles.paperWorkspace}>
      <label className={styles.searchLabel} htmlFor="paper-search">Search OpenAlex papers</label>
      <input id="paper-search" className={styles.paperSearchInput} value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="Try early dark energy" />
      {error && <p className={styles.error} role="alert">{error}</p>}
      {loading && <p className={styles.muted}>Searching...</p>}
      {!loading && query && results.length === 0 && !error && <p className={styles.muted}>No papers found yet.</p>}
      <div className={styles.paperResults}>
        {results.map((item) => {
          const title = item.display_name || 'Untitled paper';
          const authors = item.authorships?.slice(0, 3).map((entry) => entry.author?.display_name).filter(Boolean).join(', ') || 'Unknown author';
          const venue = item.primary_location?.source?.display_name || item.host_venue?.display_name || 'Unknown venue';
          const url = item.primary_location?.landing_page_url || item.ids?.openalex || item.id;
          return <article className={styles.resultItem} key={item.id}>
            <div className={styles.resultTopline}><span className={styles.resultType}>{escapeHtml(item.type_display || item.type || 'work')}</span><span className={styles.resultYear}>{item.publication_year || 'N/A'}</span></div>
            <h2 className={styles.resultTitle}>{escapeHtml(title)}</h2>
            <p className={styles.resultMeta}>{escapeHtml(authors)}</p>
            <p className={styles.resultVenue}>{escapeHtml(venue)}</p>
            <div className={styles.resultActions}><a className={styles.resultLink} href={url} target="_blank" rel="noopener noreferrer">Open</a><button className={styles.resultSave} type="button" onClick={() => void toggleSaved(item, { id: item.id, title, url, authors, year: item.publication_year, venue })}>{saved.has(item.id) ? 'Saved' : 'Save'}</button></div>
          </article>;
        })}
      </div>
    </section>
  );
}
