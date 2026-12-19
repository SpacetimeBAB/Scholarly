'use client';

import PaperSearch from '../PaperSearch';
import styles from '../dashboard.module.css';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDashboardProfile, useSavedPapers } from '../dashboard-data';
import { unsavePaper } from '../../../lib/data/library';
import { useSearchParams } from 'next/navigation';
import { PaperCard } from '../PaperSearch';
import type { Paper } from '../../../lib/papers/mapper';
import { normalizeWorkId } from '../../../lib/papers/mapper';

export default function PapersPage() {
  const savedView = useSearchParams().get('view') === 'saved';
  return <main data-testid={savedView ? 'saved-view' : undefined} className={styles.home}><header className={styles.homeHeader}><div><p className={styles.kicker}>Library</p><h1>{savedView ? 'Saved papers' : 'Search papers'}</h1><p className={styles.dashboardSub}>{savedView ? 'Your saved reading list, without another OpenAlex request.' : 'Explore OpenAlex and save the work worth returning to.'}</p></div>{savedView ? <Link className={styles.secondaryButton} href="/dashboard/papers">Search papers</Link> : <Link className={styles.secondaryButton} href="/dashboard/papers?view=saved">Saved papers</Link>}</header>{savedView ? <SavedPapersView /> : <><PaperSearch /><FoundationalPapers /></>}</main>;
}

// Recommended foundational papers for the active research area (most-cited work on the topic).
function FoundationalPapers() {
  const profile = useDashboardProfile().data;
  const interest = profile?.interestLabel && profile.interestLabel !== 'Choose an interest' ? profile.interestLabel : null;
  const query = useQuery({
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
  if (!interest) return <p className={styles.muted}>Choose a research area above to see recommended foundational papers.</p>;
  return <section aria-label="Recommended foundational papers"><h2 className={styles.sectionTitle}>Recommended foundational papers</h2>
    {query.isLoading && <p className={styles.muted}>Finding foundational papers...</p>}
    {query.error && <p className={styles.error} role="alert">{(query.error as Error).message}</p>}
    <div className={styles.paperResults} data-testid="foundational-papers">{(query.data ?? []).map((paper) => <PaperCard key={paper.id} paper={paper} showSave={false} />)}</div>
  </section>;
}

function SavedPapersView() {
  const { data: papers, isLoading, error, enrichmentFailed, retryEnrichment, enrichingIds } = useSavedPapers();
  const queryClient = useQueryClient();
  async function unsave(id: string) {
    const { error: deleteError } = await unsavePaper(id);
    if (deleteError) return;
    queryClient.setQueryData(['saved-papers'], (current: typeof papers) => (current ?? []).filter((paper) => paper.id !== id));
    await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  }
  if (isLoading) return <p className={styles.muted}>Loading saved papers...</p>;
  if (error) return <p className={styles.error} role="alert">Unable to load saved papers.</p>;
  if (!papers?.length) return <div className={styles.emptyState}><p>No saved papers yet.</p><Link className={styles.textLink} href="/dashboard/papers">Search OpenAlex</Link></div>;
  return <><div className={styles.paperResults}>{papers.map((paper) => {
    const mapped: Paper = {
      id: normalizeWorkId(paper.openalex_id) ?? paper.openalex_id,
      title: paper.title,
      year: paper.publication_year,
      venue: paper.venue ?? undefined,
      authors: paper.authors || 'Unknown author',
      abstract: paper.abstract ?? '',
      links: paper.links ?? (paper.url ? { publisher: paper.url } : {}),
      citedBy: paper.citedBy ?? 0,
      interestMatch: 0,
    };
    const normalizedId = normalizeWorkId(paper.openalex_id) ?? paper.openalex_id;
    return <div key={paper.id}><PaperCard paper={mapped} abstractLoading={enrichingIds.includes(normalizedId)} showSave={false} /><button className={styles.resultSave} type="button" onClick={() => void unsave(paper.id)}>Unsave</button></div>;
  })}</div>{enrichmentFailed && <p className={styles.muted} role="status">Some details couldn&apos;t load <button className={styles.textButton} type="button" onClick={retryEnrichment}>Retry</button></p>}</>;
}
