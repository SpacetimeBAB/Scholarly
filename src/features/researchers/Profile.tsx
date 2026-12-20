'use client';

// Profile: the right-hand side of the People view. Fetches the selected researcher's real papers and shows them with a verified badge.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import DraftEmail from './DraftEmail';
import { initials, miles, verifiedRecently, type Publication } from './helpers';
import styles from './Researchers.module.css';

type Detail = { recentPublications: Publication[]; topPublications: Publication[]; links: { openalex: string; orcid?: string } };
type Loaded = { id: string; detail: Detail | null; error: string | null };

// One paper row; opening it goes to the Papers tab.
function Paper({ p }: { p: Publication }) {
  return (
    <li className={styles.paper}>
      <Link href={`/papers?q=${encodeURIComponent(p.title)}`} className={styles.paperLink}>{p.title}</Link>
      <span className={styles.meta}>{[p.year, p.venue].filter(Boolean).join(' · ')}</span>
    </li>
  );
}

export default function Profile({ researcher }: { researcher: ResearcherSummary }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const current = loaded?.id === researcher.id ? loaded : null;

  // Fetches this researcher's recent and most-cited papers.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/researchers/${researcher.id}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json() as Detail & { error?: string };
        if (!response.ok) throw new Error(data.error ?? 'Could not load this profile.');
        setLoaded({ id: researcher.id, detail: data, error: null });
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setLoaded({ id: researcher.id, detail: null, error: e instanceof Error ? e.message : 'Could not load this profile.' });
      });
    return () => controller.abort();
  }, [researcher.id, attempt]);

  const d = miles(researcher.distanceKm);
  const verified = verifiedRecently(researcher.affiliationLastSeenYear);
  const link = current?.detail?.links.orcid ?? current?.detail?.links.openalex;
  const papers = current?.detail ? [...current.detail.recentPublications, ...current.detail.topPublications] : [];

  return (
    <article className={styles.profile} aria-labelledby="profile-name">
      <div className={styles.profileHead}>
        <div>
          <h2 id="profile-name" className={styles.profileName}>{researcher.name}</h2>
          <p className={styles.uni}>{researcher.institution.name}{d !== null && <span className={styles.distance}> · {d} mi away</span>}</p>
          {verified
            ? <p className={styles.badge}>Verified recently <span className={styles.badgeNote}>· last seen here in {researcher.affiliationLastSeenYear}</span></p>
            : <p className={styles.muted}>Affiliation date not available. Check the university&apos;s site before reaching out.</p>}
        </div>
        <div className={styles.avatar} aria-hidden="true">{initials(researcher.name)}</div>
      </div>

      <h3 className={styles.sub}>Current research</h3>
      {researcher.topics.length > 0
        ? <p className={styles.body}>{researcher.topics.join(', ')}</p>
        : <p className={styles.muted}>No topics listed.</p>}

      <h3 className={styles.sub}>Published recent papers</h3>
      {!current && <ul className={styles.paperList} aria-busy="true">{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
      {current?.error && <p role="alert" className={styles.error}>{current.error} <button type="button" className={styles.linkButton} onClick={() => { setLoaded(null); setAttempt((a) => a + 1); }}>Try again</button></p>}
      {current?.detail && (papers.length === 0
        ? <p className={styles.muted}>No papers found for this researcher.</p>
        : <ul className={styles.paperList}>{current.detail.recentPublications.map((p) => <Paper key={`r-${p.id}`} p={p} />)}</ul>)}

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => setDrafting(true)} disabled={!current}>Draft email</button>
        {link && <a className={styles.linkButton} href={link} target="_blank" rel="noopener noreferrer">{current?.detail?.links.orcid ? 'ORCID profile' : 'OpenAlex profile'}</a>}
      </div>
      {drafting && <DraftEmail open researcherId={researcher.id} name={researcher.name} publications={papers} onClose={() => setDrafting(false)} />}
    </article>
  );
}
