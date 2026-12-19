'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import styles from './dashboard.module.css';
import type { Paper } from '../../lib/papers/mapper';
import { rankPapers } from '../../lib/papers/ranking';

const DEBOUNCE_DELAY = 600;

export type SavedPaper = {
  id: string;
  openalex_id: string;
  title: string;
  url: string;
  authors: string | null;
  publication_year: number | null;
  venue: string | null;
  links?: Record<string, string>;
};

export default function PaperSearch() {
  const [query, setQuery] = useState(() => typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('q')?.trim().slice(0, 100) ?? '');
  const [results, setResults] = useState<Paper[]>([]);
  const [shownCount, setShownCount] = useState(5);
  const [tuned, setTuned] = useState(true);
  const tunedRef = useRef(true);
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
      const { data } = await supabase.from('saved_papers').select('id, openalex_id, title, url, authors, publication_year, venue, links').eq('user_id', user.id).order('created_at', { ascending: false }).limit(200);
      setSaved(new Map((data ?? []).map((paper) => [paper.openalex_id, paper])));
    });
  }, []);

  const search = useCallback(async (value: string, page = 1) => {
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
      const response = await fetch(`/api/papers?search=${encodeURIComponent(value)}&page=${page}`, { signal: controller.current.signal });
      if (!response.ok) throw new Error('Search failed');
      const data = await response.json();
      if (currentRequest === requestId.current) {
        setResults((current) => rankPapers(page === 1 ? data.results ?? [] : [...current, ...(data.results ?? [])], tunedRef.current));
        setShownCount((currentCount) => page === 1 ? 5 : currentCount);
      }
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

  async function toggleSaved(paper: Paper) {
    const supabase = getSupabaseClient();
    const existing = saved.get(paper.id);
    if (existing) {
      setSaved((current) => { const next = new Map(current); next.delete(paper.id); return next; });
      const { error: deleteError } = await supabase.from('saved_papers').delete().eq('id', existing.id);
      if (deleteError) {
        setSaved((current) => new Map(current).set(paper.id, existing));
        setError('Unable to remove this paper.');
      }
      else {
        await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
        await queryClient.invalidateQueries({ queryKey: ['saved-papers'] });
      }
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const pending: SavedPaper = { id: `pending-${paper.id}`, openalex_id: paper.id, title: paper.title, url: paper.links.publisher || paper.links.arxiv || paper.links.pdf || `https://openalex.org/${paper.id.split('/').pop()}`, authors: paper.authors, publication_year: paper.year, venue: paper.topic ?? null, links: paper.links };
    setSaved((current) => new Map(current).set(paper.id, pending));
    const { data, error: insertError } = await supabase.from('saved_papers').insert({ user_id: user.id, openalex_id: paper.id, title: paper.title, url: pending.url, authors: paper.authors, publication_year: paper.year, venue: paper.topic ?? null, links: paper.links }).select('id, openalex_id, title, url, authors, publication_year, venue, links').single();
    if (insertError || !data) {
      setSaved((current) => { const next = new Map(current); next.delete(paper.id); return next; });
      setError(insertError?.code === 'SC200' ? 'You can save up to 200 items. Remove one before saving another.' : 'Unable to save this paper.');
      return;
    }
    setSaved((current) => new Map(current).set(paper.id, data));
    await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    await queryClient.invalidateQueries({ queryKey: ['saved-papers'] });
  }

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); controller.current?.abort(); }, []);

  return (
    <section className={styles.paperWorkspace}>
      <label className={styles.searchLabel} htmlFor="paper-search">Search OpenAlex papers</label>
      <input id="paper-search" className={styles.paperSearchInput} value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="Try early dark energy" />
      {error && <p className={styles.error} role="alert">{error}</p>}
      {loading && <p className={styles.muted}>Searching...</p>}
      {!loading && query && results.length === 0 && !error && <p className={styles.muted}>No papers found yet.</p>}
      <label className={styles.tunedToggle}><input type="checkbox" checked={tuned} onChange={(event) => { const next = event.target.checked; tunedRef.current = next; setTuned(next); setResults((current) => rankPapers(current, next)); }} /> Tune results for your interest</label>
      <div className={styles.paperResults} data-testid="paper-results">
        {results.slice(0, shownCount).map((item) => <PaperCard key={item.id} paper={item} saved={saved.has(item.id)} onSave={() => void toggleSaved(item)} />)}
      </div>
      {shownCount < Math.min(results.length, 100) && <button className={styles.secondaryButton} type="button" onClick={() => { if (shownCount >= results.length && results.length < 100) void search(query, Math.floor(results.length / 25) + 1); setShownCount((count) => Math.min(count + 5, 100)); }}>Show 5 more</button>}
    </section>
  );
}

export function PaperCard({ paper, saved = false, onSave, degraded = false, abstractLoading = false, showSave = true }: {
  paper: Paper;
  saved?: boolean;
  onSave?: () => void;
  degraded?: boolean;
  abstractLoading?: boolean;
  showSave?: boolean;
}) {
  const links = Object.entries(paper.links).filter(([, value], index, entries) => {
    try {
      const host = new URL(value).hostname;
      return entries.findIndex(([, candidate]) => {
        try { return new URL(candidate).hostname === host; } catch { return false; }
      }) === index;
    } catch { return false; }
  });
  const labels: Record<string, string> = { publisher: 'Publisher', arxiv: 'arXiv', pdf: 'Free PDF' };
  return <article className={styles.resultItem} data-testid="paper-result">
    <div className={styles.resultTopline}><span className={styles.resultType}>Research paper</span><span className={styles.resultYear}>{paper.year || 'N/A'}</span></div>
    <h2 className={styles.resultTitle}>{paper.title}</h2><p className={styles.resultMeta}>{paper.authors}</p><p className={styles.resultVenue}>{paper.topic || paper.venue || 'OpenAlex'}</p>
    {degraded && <p className={styles.muted} role="status">Some details are temporarily unavailable.</p>}
    {abstractLoading && <span className={styles.abstractSkeleton} aria-label="Loading abstract" />}
    {paper.abstract && <AbstractPreview text={paper.abstract} />}
    <div className={styles.resultActions}>{links.map(([kind, href]) => <a className={styles.resultLink} title={kind === 'arxiv' ? 'Open arXiv preprint' : undefined} key={href} href={href} target="_blank" rel="noopener noreferrer">{labels[kind]}</a>)}{showSave && <button className={styles.resultSave} type="button" onClick={onSave}>{saved ? 'Saved' : 'Save'}</button>}</div>
  </article>;
}

function AbstractPreview({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  return <div className={styles.paperAbstract} data-testid="paper-abstract"><p>{expanded ? text : text.slice(0, 280)}{!expanded && text.length > 280 ? '…' : ''}</p>{text.length > 280 && <button className={styles.textButton} type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? 'Read less' : 'Read more'}</button>}</div>;
}
