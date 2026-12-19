"use client";

import Link from 'next/link';
import { useDashboardProfile, useDashboardSummary, useFoundationalPapers, useRecommendations } from './dashboard-data';
import { clearRecentSearches as clearSearchTrail } from '../../lib/data/library';
import { useQueryClient } from '@tanstack/react-query';
import AssistantBox from './AssistantBox';
import styles from './dashboard.module.css';

export default function Dashboard() {
  const profileQuery = useDashboardProfile();
  const summaryQuery = useDashboardSummary();
  const recommendationsQuery = useRecommendations(profileQuery.data);
  const reads = useFoundationalPapers(profileQuery.data?.interestLabel && profileQuery.data.interestLabel !== 'Choose an interest' ? profileQuery.data.interestLabel : null);
  const profile = profileQuery.data;
  const summary = summaryQuery.data;
  const loading = profileQuery.isLoading || summaryQuery.isLoading;
  const error = profileQuery.error || summaryQuery.error || recommendationsQuery.error;
  const queryClient = useQueryClient();
  async function clearRecentSearches() {
    const { error: clearError } = await clearSearchTrail();
    if (!clearError) await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  }

  return <main className={styles.home}>
    <header className={styles.homeHeader}><div><p className={styles.kicker}>Dashboard</p><h1>Good to see you{profile?.name ? `, ${profile.name.split(' ')[0]}` : ''}.</h1><p className={styles.dashboardSub}>A calm place to keep your next question moving.</p></div><Link className={styles.searchBtn} href="/dashboard/papers">Search papers</Link></header>
    {error && <p className={styles.error} role="alert">Unable to load your dashboard.</p>}
    {loading ? <p className={styles.muted}>Loading your research desk...</p> : <>
      <AssistantBox />
      <section className={styles.homeGrid} aria-label="Research overview">
        <article className={`${styles.homeCard} ${styles.interestOverview}`}><p className={styles.cardEyebrow}>Active interest</p><h2>{profile?.interestLabel ?? 'Choose an interest'}</h2><p className={styles.muted}>Switch or add areas with the Researching menu above.</p></article>
        <article className={styles.homeCard}><p className={styles.cardEyebrow}>Saved papers</p><strong data-testid="saved-paper-count" className={styles.bigNumber}>{summary?.savedPaperCount ?? 0}</strong><Link href="/dashboard/papers?view=saved" className={styles.textLink}>Open saved papers</Link></article>
        <article className={styles.homeCard}><p className={styles.cardEyebrow}>Saved researchers</p><strong data-testid="saved-researcher-count" className={styles.bigNumber}>{summary?.savedResearcherCount ?? 0}</strong><Link href="/dashboard/researchers?view=saved" className={styles.textLink}>Open saved researchers</Link></article>
      </section>
      <section className={styles.homeCard} aria-label="Papers to read">
        <p className={styles.cardEyebrow}>Recommended reads</p>
        {!reads.data?.length ? <p className={styles.muted}>{reads.error ? (reads.error as Error).message : 'Pick a research area to see papers worth reading first.'}</p> : <div className={styles.homeList}>{reads.data.slice(0, 3).map((paper) => <Link className={styles.homeListItem} key={paper.id} href={`/dashboard/papers/read/${encodeURIComponent(paper.id)}`}><span><strong>{paper.title}</strong><small>{paper.authors}{paper.year ? ` · ${paper.year}` : ''}</small></span><em>Read</em></Link>)}</div>}
      </section>
      <section className={styles.homeColumns}>
        <article className={styles.homeCard}><div className={styles.sectionHeading}><div><p className={styles.cardEyebrow}>Nearby research</p><h2>Three places to start</h2></div><Link href="/dashboard/researchers" className={styles.textLink}>View all</Link></div>{!recommendationsQuery.data?.recommendations?.length ? <p className={styles.muted}>Set a location in Find researchers to see nearby suggestions.</p> : <div className={styles.homeList}>{recommendationsQuery.data.recommendations.slice(0, 3).map((recommendation) => <Link className={styles.homeListItem} key={recommendation.id} href={`/dashboard/researchers?researcher=${encodeURIComponent(recommendation.id)}`}><span><strong>{recommendation.name}</strong><small>{recommendation.institution.name}{recommendation.topics[0] ? ` · working on ${recommendation.topics[0]}` : ''}</small></span><em>{recommendation.distanceKm === null ? 'Nearby' : `${Math.round(recommendation.distanceKm)} km`}</em></Link>)}</div>}</article>
        <article className={styles.homeCard}><div className={styles.sectionHeading}><div><p className={styles.cardEyebrow}>Recent searches</p><h2>Your trail</h2></div>{summary?.recentSearches.length ? <button className={styles.textButton} type="button" onClick={() => void clearRecentSearches()}>Clear</button> : null}</div>{!summary?.recentSearches.length ? <p className={styles.muted}>Searches you make will appear here.</p> : <div className={styles.searchTrail}>{summary.recentSearches.map((search) => search.kind === 'paper' ? <Link key={search.id} href={`/dashboard/papers?q=${encodeURIComponent(search.query)}`}>{search.query}</Link> : search.kind === 'topic' ? <Link key={search.id} href={`/dashboard/researchers?topic=${encodeURIComponent(search.query)}`}>{search.query}</Link> : <Link key={search.id} href={`/dashboard/researchers?researcher=${encodeURIComponent(search.query)}`}>{search.query}</Link>)}</div>}</article>
      </section>
    </>}
  </main>;
}
