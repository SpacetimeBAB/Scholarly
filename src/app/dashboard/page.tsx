'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import Navigation from '@/components/Navigation';
import styles from './dashboard.module.css';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { encodeGeohash } from '../../lib/recommendations/geohash';
import { geolocationErrorMessage } from '../../lib/recommendations/geolocation';

const DEBOUNCE_DELAY = 600;

interface Paper {
  id: string;
  title: string;
  url: string;
  authors?: string;
  publication_year?: number | null;
  venue?: string;
}

interface SearchResult {
  id: string;
  display_name: string;
  publication_year: number | null;
  type_display: string;
  type: string;
  primary_location?: {
    source?: { display_name: string };
    landing_page_url?: string;
  };
  host_venue?: {
    display_name: string;
  };
  authorships?: Array<{
    author?: { display_name: string };
  }>;
  ids?: { openalex: string };
}

interface SavedPaper {
  id: string;
  openalex_id: string;
  title: string;
  url: string;
  authors: string | null;
  publication_year: number | null;
  venue: string | null;
}

interface Recommendation {
  id: string;
  name: string;
  institution: string;
  distanceKm: number;
  matchScore: number;
  matchReasons: string[];
}


const escapeHtml = (value: string = ''): string =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export default function Dashboard() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [savedPapers, setSavedPapers] = useState<Map<string, SavedPaper>>(new Map());
  const [overlayActive, setOverlayActive] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);
  const activeFetchController = useRef<AbortController | null>(null);
  const searchRequestId = useRef(0);
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState("");
  const [profileError, setProfileError] = useState("");
  const [activeInterest, setActiveInterest] = useState('');
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [place, setPlace] = useState('');
  const [radiusKm, setRadiusKm] = useState(50);
  const [recommendationLoading, setRecommendationLoading] = useState(false);
  const [recommendationError, setRecommendationError] = useState('');
  const [locationConsent, setLocationConsent] = useState(false);
  const [locationLabel, setLocationLabel] = useState('');

  useEffect(() => {
    async function fetchUserProfile() {
      const supabase = getSupabaseClient();

      const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user){
      setProfileError("Unable to load your account.");
      router.replace('/');
      return;
    }

    setUserId(user.id);

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("name, active_interest_id, custom_interest")
      .eq("id", user.id)
      .single();

    if (error){
      setProfileError("Unable to load your profile.");
      return;
    }
    setUserName(profile?.name ?? "");

    if (profile.custom_interest) {
      setActiveInterest(profile.custom_interest);
    } else if (profile.active_interest_id) {
      const { data: interest } = await supabase
        .from('research_interests')
        .select('label')
        .eq('id', profile.active_interest_id)
        .maybeSingle();

      setActiveInterest(interest?.label ?? '');
    }

    const { data: saved, error: savedError } = await supabase
      .from('saved_papers')
      .select('id, openalex_id, title, url, authors, publication_year, venue')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (savedError) {
      setProfileError('Unable to load your saved papers.');
      return;
    }

    setSavedPapers(new Map((saved ?? []).map((paper) => [paper.openalex_id, paper])));
  }
  fetchUserProfile();
}, [router]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') {
        supabase.auth.getUser().then(({ data: { user } }) => {
          if (!user) router.replace('/');
        });
      }
    });

    return () => subscription.unsubscribe();
  }, [router]);



  const handleSavePaper = useCallback(async (paper: Paper) => {
    if (!userId) return;

    const supabase = getSupabaseClient();
    const existing = savedPapers.get(paper.id);

    if (existing) {
      const { error } = await supabase.from('saved_papers').delete().eq('id', existing.id);
      if (error) {
        setProfileError('Unable to remove this paper.');
        return;
      }

      setSavedPapers((previous) => {
        const next = new Map(previous);
        next.delete(paper.id);
        return next;
      });
      return;
    }

    const { data, error } = await supabase
      .from('saved_papers')
      .insert({
        user_id: userId,
        openalex_id: paper.id,
        title: paper.title,
        url: paper.url,
        authors: paper.authors ?? null,
        publication_year: paper.publication_year ?? null,
        venue: paper.venue ?? null,
      })
      .select('id, openalex_id, title, url, authors, publication_year, venue')
      .single();

    if (error || !data) {
      setProfileError('Unable to save this paper.');
      return;
    }

    setSavedPapers((previous) => new Map(previous).set(paper.id, data));
  }, [savedPapers, userId]);

  const loadRecommendations = useCallback(async (location?: GeolocationPosition) => {
    setRecommendationLoading(true);
    setRecommendationError('');

    const body = location
      ? { geohash: encodeGeohash(location.coords.latitude, location.coords.longitude, 5), radiusKm }
      : { place, radiusKm, consent: true };
    const requestBody = { ...body, consent: true };
    const response = await fetch('/api/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    const data = await response.json();
    if (!response.ok) {
      setRecommendationError(data.error ?? 'Unable to load nearby research.');
    } else {
      setRecommendations(data.recommendations ?? []);
      if (data.location?.label) {
        setPlace(data.location.label);
        setLocationLabel(data.location.label);
      }
    }
    setRecommendationLoading(false);
  }, [place, radiusKm]);

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setRecommendationError('Location is unavailable. Enter a city or ZIP code instead.');
      return;
    }

    if (!locationConsent) {
      setRecommendationError('Your area is used only to find nearby research. We save an approximate area, not your exact location.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => void loadRecommendations(position),
      (error) => setRecommendationError(geolocationErrorMessage(error.code)),
      { maximumAge: 300000, timeout: 10000 },
    );
  }

  async function removeLocation() {
    const response = await fetch('/api/recommendations', { method: 'DELETE' });
    if (!response.ok) {
      setRecommendationError('Unable to remove your saved location.');
      return;
    }
    setPlace('');
    setLocationLabel('');
    setRecommendations([]);
    setRecommendationError('');
  }

  const fetchOpenAlexResults = useCallback(
    async (query: string) => {
      if (!query.trim()) {
        setResults([]);
        setLoading(false);
        return;
      }

      setLoading(true);

      if (activeFetchController.current) {
        activeFetchController.current.abort();
      }

      activeFetchController.current = new AbortController();
      const requestId = ++searchRequestId.current;

      try {
        const url = `/api/openalex?search=${encodeURIComponent(query)}`;

          const response = await fetch(url, {
          signal: activeFetchController.current.signal,
        });

        if (!response.ok) {
          throw new Error(`OpenAlex request failed with status ${response.status}`);
        }

        const data = await response.json();
        if (requestId === searchRequestId.current) {
          setResults(data.results || []);
        }
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          console.error('Error fetching results:', error);
        }
      } finally {
        if (requestId === searchRequestId.current) {
          setLoading(false);
        }
      }
    },
    []
  );

  const handleSearchInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const rawQuery = e.target.value;
      const query = rawQuery.trim();
      setSearchQuery(rawQuery);

      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }

      if (!query) {
        setResults([]);
        return;
      }

      debounceTimer.current = setTimeout(() => {
        fetchOpenAlexResults(query);
      }, DEBOUNCE_DELAY);
    },
    [fetchOpenAlexResults]
  );

  useEffect(() => () => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    activeFetchController.current?.abort();
  }, []);

  const handleOpenSearch = () => {
    setOverlayActive(true);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);
  };

  const handleCloseOverlay = () => {
    setOverlayActive(false);
  };

  return (
    <>
      <Navigation />

      <div className={styles.dashboard}>
        <aside className={styles.sidebar}>
          <div className={styles.profileCard}>
            <Image
              className={styles.profileImg}
              src="/images/pfp.jpg"
              alt="pfp"
              width={64}
              height={64}
            />
            <div className={styles.profileMeta}>
              <h3>{userName || "User"}</h3>
              <p className={styles.muted}>Research assistant</p>
            </div>
          </div>

          <div className={`${styles.card} ${styles.interestCard}`}>
            <h4>Active Search Interest</h4>
            <p className={styles.interest}>{activeInterest || 'No active interest selected yet.'}</p>
          </div>

          <section className={`${styles.card} ${styles.recommendationCard}`}>
            <div className={styles.sectionHeading}>
              <div>
                <h4>Nearby research</h4>
                <p className={styles.muted}>Sorted by interest match, then distance.</p>
              </div>
              <span className={styles.radiusValue}>{radiusKm} km</span>
            </div>
            <input
              className={styles.locationInput}
              value={place}
              onChange={(event) => setPlace(event.target.value)}
              placeholder="City or ZIP code"
              aria-label="City or ZIP code"
            />
            <p className={styles.locationConsent}>
              Your area is used only to find nearby research. We save an approximate area, not your exact location.
            </p>
            <label className={styles.consentToggle}>
              <input type="checkbox" checked={locationConsent} onChange={(event) => setLocationConsent(event.target.checked)} />
              Allow browser location access
            </label>
            <div className={styles.recommendationActions}>
              <button type="button" className={styles.secondaryButton} onClick={useCurrentLocation}>Use my area</button>
              <button type="button" className={styles.secondaryButton} onClick={() => void loadRecommendations()} disabled={!place.trim() || recommendationLoading}>
                {recommendationLoading ? 'Finding...' : 'Find nearby'}
              </button>
            </div>
            <label className={styles.radiusControl}>
              <span>Search radius</span>
              <input type="range" min="5" max="500" step="5" value={radiusKm} onChange={(event) => setRadiusKm(Number(event.target.value))} />
            </label>
            {locationLabel && <p className={styles.locationLabel}>Using: {locationLabel}</p>}
            {locationLabel && <button type="button" className={styles.removeLocation} onClick={() => void removeLocation()}>Remove my location</button>}
            {recommendationError && <p className={styles.error} role="alert">{recommendationError}</p>}
            {!recommendationLoading && !recommendationError && recommendations.length === 0 && place && (
              <p className={styles.muted}>No matching researchers found within {radiusKm} km. Try a larger radius.</p>
            )}
            {recommendations.length > 0 && (
              <div className={styles.recommendationList}>
                {recommendations.map((recommendation) => (
                  <a key={recommendation.id} className={styles.recommendationItem} href={`https://openalex.org/${recommendation.id.split('/').pop()}`} target="_blank" rel="noopener noreferrer">
                    <span>
                      <strong>{recommendation.name}</strong>
                      <small>{recommendation.institution}</small>
                    </span>
                    <em>{Math.round(recommendation.distanceKm)} km</em>
                  </a>
                ))}
              </div>
            )}
          </section>

          <div className={`${styles.card} ${styles.savedPapers}`}>
            <h4>Saved Papers</h4>
            <div className={styles.savedPapersList}>
              {savedPapers.size === 0 ? (
                <p className={styles.muted}>No papers saved yet.</p>
              ) : (
                Array.from(savedPapers.values())
                  .slice(0, 5)
                  .map((paper) => (
                    <div key={paper.id} className={styles.savedPaperItem}>
                      <span>{escapeHtml(paper.title)}</span>
                      <a href={paper.url} target="_blank" rel="noopener noreferrer">
                        Open
                      </a>
                    </div>
                  ))
              )}
            </div>
            <div className={styles.stats}>
              <div className={styles.stat}>
                <div className={styles.statNumber}>{savedPapers.size}</div>
                <div className={styles.statLabel}>Papers Saved</div>
              </div>
            </div>
          </div>
        </aside>

        <main className={styles.mainContent}>
          <div className={styles.mainHeader}>
            <div>
              <h2 className={styles.dashboardTitle}>Find Research</h2>
              <p className={styles.dashboardSub}>Search academic papers</p>
            </div>
            <button className={styles.searchBtn} onClick={handleOpenSearch}>
              Search
            </button>
          </div>

          {profileError && <p className={styles.error} role="alert">{profileError}</p>}

          <div className={`${styles.searchOverlay} ${overlayActive ? styles.active : ''}`} onClick={handleCloseOverlay}>
            <div className={styles.searchBox} onClick={(e) => e.stopPropagation()}>
              <input
                ref={searchInputRef}
                id="searchy"
                type="text"
                className={styles.searchInput}
                placeholder="Search papers..."
                value={searchQuery}
                onChange={handleSearchInput}
              />

              <div className={styles.searchResults}>
                {loading && (
                  <div className={styles.searchLoading}>
                    <span className={styles.loadingSpinner}></span>
                    <span>Searching...</span>
                  </div>
                )}

                {!loading && results.length === 0 && searchQuery && (
                  <p className={styles.muted}>No results found.</p>
                )}

                {results.map((item) => {
                  const title = item.display_name || 'Untitled paper';
                  const authors = item.authorships
                    ?.slice(0, 3)
                    .map((entry) => entry.author?.display_name)
                    .filter(Boolean)
                    .join(', ') || 'Unknown author';
                  const year = item.publication_year || 'N/A';
                  const venue = item.primary_location?.source?.display_name || item.host_venue?.display_name || 'Unknown venue';
                  const type = item.type_display || item.type || 'work';
                  const url = item.primary_location?.landing_page_url || item.ids?.openalex || item.id || '#';
                  const paperId = item.id || url;

                  return (
                    <div key={paperId} className={styles.resultItem}>
                      <div className={styles.resultTopline}>
                        <span className={styles.resultType}>{escapeHtml(type)}</span>
                        <span className={styles.resultYear}>{escapeHtml(String(year))}</span>
                      </div>
                      <div className={styles.resultTitle}>{escapeHtml(title)}</div>
                      <div className={styles.resultMeta}>{escapeHtml(authors)}</div>
                      <div className={styles.resultVenue}>{escapeHtml(venue)}</div>
                      <div className={styles.resultActions}>
                        <a className={styles.resultLink} href={url} target="_blank" rel="noopener noreferrer">
                          Open
                        </a>
                        <button
                          className={styles.resultSave}
                          onClick={() =>
                            handleSavePaper({
                              id: paperId,
                              title,
                              url,
                              authors,
                              publication_year: item.publication_year,
                              venue,
                            })
                          }
                        >
                          {savedPapers.has(paperId) ? 'Saved' : 'Save'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
