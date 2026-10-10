'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import styles from './dashboard.module.css';
import type { Institution } from '../../lib/recommendations/types';

type Recommendation = { id: string; name: string; institution: Institution; distanceKm: number };
type Profile = { name: string | null; active_interest_id: string | null; custom_interest: string | null; location_geohash: string | null; radius_km: number | null };
type SavedPaper = { id: string; title: string; url: string };

export default function Dashboard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [interestLabel, setInterestLabel] = useState('Choose an interest');
  const [savedPapers, setSavedPapers] = useState<SavedPaper[]>([]);
  const [savedResearchers, setSavedResearchers] = useState<Array<{ researcher_id: string; name: string; institution_name: string }>>([]);
  const [recentSearches, setRecentSearches] = useState<Array<{ id: number; query: string }>>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadHome() {
      const supabase = getSupabaseClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) return;
      const { data: profileData, error: profileError } = await supabase.from('profiles').select('name, active_interest_id, custom_interest, location_geohash, radius_km').eq('id', user.id).single();
      if (profileError) { setError('Unable to load your dashboard.'); setLoading(false); return; }
      const nextProfile = profileData as Profile;
      setProfile(nextProfile);
      if (nextProfile.custom_interest) setInterestLabel(nextProfile.custom_interest);
      else if (nextProfile.active_interest_id) {
        const { data: interest } = await supabase.from('research_interests').select('label').eq('id', nextProfile.active_interest_id).maybeSingle();
        setInterestLabel(interest?.label ?? 'Choose an interest');
      }
      const [{ data: papers }, { data: researchers }, { data: searches }] = await Promise.all([
        supabase.from('saved_papers').select('id, title, url').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('saved_researchers').select('researcher_id, name, institution_name').eq('user_id', user.id).order('saved_at', { ascending: false }),
        supabase.from('recent_searches').select('id, query').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10),
      ]);
      setSavedPapers((papers ?? []) as SavedPaper[]);
      setSavedResearchers((researchers ?? []) as Array<{ researcher_id: string; name: string; institution_name: string }>);
      setRecentSearches((searches ?? []) as Array<{ id: number; query: string }>);
      if (nextProfile.location_geohash) {
        const response = await fetch('/api/recommendations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ geohash: nextProfile.location_geohash, radiusKm: nextProfile.radius_km ?? 50, consent: true }) });
        const data = await response.json();
        if (response.ok) setRecommendations(data.recommendations ?? []);
      }
      setLoading(false);
    }
    void loadHome();
  }, []);

  return <main className={styles.home}>
    <header className={styles.homeHeader}><div><p className={styles.kicker}>Dashboard</p><h1>Good to see you{profile?.name ? `, ${profile.name.split(' ')[0]}` : ''}.</h1><p className={styles.dashboardSub}>A calm place to keep your next question moving.</p></div><Link className={styles.searchBtn} href="/dashboard/papers">Search papers</Link></header>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {loading ? <p className={styles.muted}>Loading your research desk...</p> : <>
      <section className={styles.homeGrid} aria-label="Research overview">
        <article className={`${styles.homeCard} ${styles.interestOverview}`}><p className={styles.cardEyebrow}>Active interest</p><h2>{interestLabel}</h2><Link href="/login/signup-interests?edit=1" className={styles.textLink}>Edit interest</Link></article>
        <article className={styles.homeCard}><p className={styles.cardEyebrow}>Saved papers</p><strong className={styles.bigNumber}>{savedPapers.length}</strong><Link href="/dashboard/papers" className={styles.textLink}>Open library</Link></article>
        <article className={styles.homeCard}><p className={styles.cardEyebrow}>Saved researchers</p><strong className={styles.bigNumber}>{savedResearchers.length}</strong><Link href="/dashboard/researchers" className={styles.textLink}>Find more</Link></article>
      </section>
      <section className={styles.homeColumns}>
        <article className={styles.homeCard}><div className={styles.sectionHeading}><div><p className={styles.cardEyebrow}>Nearby research</p><h2>Three places to start</h2></div><Link href="/dashboard/researchers" className={styles.textLink}>View all</Link></div>{recommendations.length === 0 ? <p className={styles.muted}>Set a location in Find researchers to see nearby suggestions.</p> : <div className={styles.homeList}>{recommendations.slice(0, 3).map((recommendation) => <Link className={styles.homeListItem} key={recommendation.id} href={`/dashboard/researchers?researcher=${encodeURIComponent(recommendation.id)}`}><span><strong>{recommendation.name}</strong><small>{recommendation.institution.name}</small></span><em>{Math.round(recommendation.distanceKm)} km</em></Link>)}</div>}</article>
        <article className={styles.homeCard}><div className={styles.sectionHeading}><div><p className={styles.cardEyebrow}>Recent searches</p><h2>Your trail</h2></div></div>{recentSearches.length === 0 ? <p className={styles.muted}>Searches you make will appear here.</p> : <div className={styles.searchTrail}>{recentSearches.map((search) => <span key={search.id}>{search.query}</span>)}</div>}</article>
      </section>
      <section className={styles.homeCard}><div className={styles.sectionHeading}><div><p className={styles.cardEyebrow}>Saved papers</p><h2>Keep the useful ones close</h2></div><Link href="/dashboard/papers" className={styles.textLink}>See library</Link></div>{savedPapers.length === 0 ? <p className={styles.muted}>No papers saved yet. Search OpenAlex to build your reading list.</p> : <div className={styles.paperPreview}>{savedPapers.slice(0, 4).map((paper) => <a key={paper.id} href={paper.url} target="_blank" rel="noopener noreferrer">{paper.title}</a>)}</div>}</section>
    </>}
  </main>;
}
