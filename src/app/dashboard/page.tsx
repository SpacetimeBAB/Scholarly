"use client";

import Link from 'next/link';
import { useDashboardProfile, useDashboardSummary, useRecommendations } from './dashboard-data';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import styles from './dashboard.module.css';

export default function Dashboard() {
  const profileQuery = useDashboardProfile();
  const summaryQuery = useDashboardSummary();
  const recommendationsQuery = useRecommendations(profileQuery.data);
  const profile = profileQuery.data;
  const summary = summaryQuery.data;
  const loading = profileQuery.isLoading || summaryQuery.isLoading;
  const error = profileQuery.error || summaryQuery.error || recommendationsQuery.error;
  const queryClient = useQueryClient();
  async function clearRecentSearches() {
    const supabase = getSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error: clearError } = await supabase.from('recent_searches').delete().eq('user_id', user.id);
    if (!clearError) await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  }

  return <main className={styles.home}>
    <header className={styles.homeHeader}><div><p className={styles.kicker}>Dashboard</p><h1>Good to see you{profile?.name ? `, ${profile.name.split(' ')[0]}` : ''}.</h1><p className={styles.dashboardSub}>A calm place to keep your next question moving.</p></div><Link className={styles.searchBtn} href="/dashboard/papers">Search papers</Link></header>
    {error && <p className={styles.error} role="alert">Unable to load your dashboard.</p>}
    {loading ? <p className={styles.muted}>Loading your research desk...</p> : <>
      <section className={styles.homeGrid} aria-label="Research overview">
        <article className={`${styles.homeCard} ${styles.interestOverview}`}><p className={styles.cardEyebrow}>Active interest</p><h2>{profile?.interestLabel ?? 'Choose an interest'}</h2><Link href="/login/signup-interests?edit=1" className={styles.textLink}>Edit interest</Link></article>
        <article className={styles.homeCard}><p className={styles.cardEyebrow}>Saved papers</p><strong data-testid="saved-paper-count" className={styles.bigNumber}>{summary?.savedPaperCount ?? 0}</strong><Link href="/dashboard/papers?view=saved" className={styles.textLink}>Open saved papers</Link></article>
        <article className={styles.homeCard}><p className={styles.cardEyebrow}>Saved researchers</p><strong data-testid="saved-researcher-count" className={styles.bigNumber}>{summary?.savedResearcherCount ?? 0}</strong><Link href="/dashboard/researchers?view=saved" className={styles.textLink}>Open saved researchers</Link></article>
      </section>
      <section className={styles.homeColumns}>
        <article className={styles.homeCard}><div className={styles.sectionHeading}><div><p className={styles.cardEyebrow}>Nearby research</p><h2>Three places to start</h2></div><Link href="/dashboard/researchers" className={styles.textLink}>View all</Link></div>{!recommendationsQuery.data?.recommendations?.length ? <p className={styles.muted}>Set a location in Find researchers to see nearby suggestions.</p> : <div className={styles.homeList}>{recommendationsQuery.data.recommendations.slice(0, 3).map((recommendation) => <Link className={styles.homeListItem} key={recommendation.id} href={`/dashboard/researchers?researcher=${encodeURIComponent(recommendation.id)}`}><span><strong>{recommendation.name}</strong><small>{recommendation.institution.name}</small></span><em>{recommendation.distanceKm === null ? 'Nearby' : `${Math.round(recommendation.distanceKm)} km`}</em></Link>)}</div>}</article>
        <article className={styles.homeCard}><div className={styles.sectionHeading}><div><p className={styles.cardEyebrow}>Recent searches</p><h2>Your trail</h2></div>{summary?.recentSearches.length ? <button className={styles.textButton} type="button" onClick={() => void clearRecentSearches()}>Clear</button> : null}</div>{!summary?.recentSearches.length ? <p className={styles.muted}>Searches you make will appear here.</p> : <div className={styles.searchTrail}>{summary.recentSearches.map((search) => search.kind === 'paper' ? <Link key={search.id} href={`/dashboard/papers?q=${encodeURIComponent(search.query)}`}>{search.query}</Link> : search.kind === 'topic' ? <Link key={search.id} href={`/dashboard/researchers?topic=${encodeURIComponent(search.query)}`}>{search.query}</Link> : <Link key={search.id} href={`/dashboard/researchers?researcher=${encodeURIComponent(search.query)}`}>{search.query}</Link>)}</div>}</article>
      </section>
    </>}
  </main>;
}
