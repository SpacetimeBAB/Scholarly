'use client';

// Profile: the detail pane of the People view. Fetches the selected researcher's real papers and counts.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { ResearcherSummary } from '../../lib/recommendations/types';
import { localReset } from '../../lib/resetTime';
import EmailedLine from '../emails/EmailedLine';
import DraftEmail from './DraftEmail';
import MatchEvidence from './MatchEvidence';
import { initials, miles, profileContent, touchesArea, verifiedRecently, type Publication } from './helpers';
import styles from './Researchers.module.css';

type Detail = { worksCount: number; recentPublications: Publication[]; topPublications: Publication[]; links: { openalex: string; orcid?: string } };
type Loaded = { id: string; detail: Detail | null; error: string | null };

// One paper row with a link into the Papers tab; lit up when the match card points at it.
function Paper({ p, lit }: { p: Publication; lit: boolean }) {
  return (
    <li className={`${styles.paper} ${lit ? styles.lit : ''}`}>
      <div>
        <p className={styles.paperTitle}>{p.title}</p>
        <p className={styles.meta}>{[p.year, p.venue].filter(Boolean).join(' · ')}</p>
      </div>
      <Link href={`/papers?id=${p.id}&q=${encodeURIComponent(p.title)}`} className={styles.textLink} aria-label={`Read ${p.title} in Papers`}>Read in Papers →</Link>
    </li>
  );
}

export default function Profile({ researcher, area, from, customSpot, onOpenMap }: { researcher: ResearcherSummary; area: string | null; from: string; customSpot: boolean; onOpenMap?: (universityId: string) => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [lit, setLit] = useState<string[]>([]); // papers the match card is pointing at
  const current = loaded?.id === researcher.id ? loaded : null;

  // Fetches this researcher's recent papers and totals.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/researchers/${researcher.id}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => null) as (Detail & { error?: string }) | null;
        if (!response.ok || !data) throw new Error(localReset(data?.error ?? 'Could not load this profile.'));
        setLoaded({ id: researcher.id, detail: data, error: null });
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setLoaded({ id: researcher.id, detail: null, error: e instanceof Error ? e.message : 'Could not load this profile.' });
      });
    return () => controller.abort();
  }, [researcher.id, attempt]);

  const detail = current?.detail ?? null;
  const content = profileContent(researcher);
  const d = miles(researcher.distanceKm);
  const link = detail?.links.orcid ?? detail?.links.openalex;
  const recent = detail?.recentPublications ?? [];
  const years = recent.map((p) => p.year).filter((y): y is number => y !== null);
  const matches = area ? recent.filter((p) => touchesArea(p, area)).map((p) => p.id) : [];
  // Only numbers we actually have go in the stat strip.
  const stats = [
    d !== null && `${d} mi`,
    years.length > 0 && `Active ${Math.max(...years)}`,
    recent.length > 0 && `${recent.length} recent ${recent.length === 1 ? 'paper' : 'papers'}`,
  ].filter((s): s is string => typeof s === 'string');

  return (
    <article className={styles.profile} aria-labelledby="profile-name">
      {/* Header: who they are and what you can do, with initials and key numbers on the right */}
      <header className={styles.profileHead}>
        <div className={styles.identity}>
          <h2 id="profile-name" className={styles.profileName}>{researcher.name}</h2>
          <p className={styles.uni}>{researcher.institution.name || 'Affiliation not listed'}{d !== null && ` · ${d} mi ${customSpot ? 'from your custom spot' : 'away'}`}</p>
          {verifiedRecently(researcher.affiliationLastSeenYear)
            ? <p className={styles.badge}><span aria-hidden="true">✓ </span>Verified recently · {researcher.affiliationLastSeenYear}</p>
            : <p className={styles.muted}>Affiliation date not available. Check the university&apos;s site before reaching out.</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={() => setDrafting(true)} disabled={!current}>Draft email →</button>
            {link && <a className={styles.outline} href={link} target="_blank" rel="noopener noreferrer">{detail?.links.orcid ? 'ORCID profile' : 'OpenAlex profile'}</a>}
          </div>
          <EmailedLine researcherId={researcher.id} />
        </div>
        <div className={styles.aside}>
          <div className={styles.avatar} aria-hidden="true">{initials(researcher.name)}</div>
          {stats.length > 0 && <ul className={styles.stats}>{stats.map((s) => <li key={s}>{s}</li>)}</ul>}
        </div>
      </header>

      <div className={styles.profileGrid}>
        <div className={styles.column}>
          <section>
            <h3 className={styles.sub}>Current research</h3>
            {content.currentResearch.length > 0
              ? <ul className={styles.chips}>{content.currentResearch.map((topic) => <li key={topic}>{topic}</li>)}</ul>
              : <p className={styles.muted}>No topics listed.</p>}
          </section>
          {/* Someone looked up by name was not matched to the area, so there is nothing to explain */}
          {area && <MatchEvidence area={area} papers={recent} matches={matches} found={researcher.recentWorks} onPoint={setLit} />}
          {researcher.institution.name && <section className={styles.locationCard}>
            {/* Decorative street pattern, not a real map */}
            <div className={styles.mapArt} aria-hidden="true"><span /></div>
            <div className={styles.locationText}>
              <p className={styles.body}><strong>{researcher.institution.name}</strong>{d !== null && ` · ${d} mi from ${from}`}</p>
              {onOpenMap && <button type="button" className={styles.textLink} onClick={() => onOpenMap(researcher.institution.id)}>Open in Map →</button>}
            </div>
          </section>}
        </div>
        <section>
          <h3 className={styles.sub}>Published recent papers</h3>
          {!current && <ul className={styles.paperList} aria-busy="true">{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
          {current?.error && <p role="alert" className={styles.error}>{current.error} <button type="button" className={styles.linkButton} onClick={() => { setLoaded(null); setAttempt((a) => a + 1); }}>Try again</button></p>}
          {detail && (recent.length === 0
            ? <p className={styles.muted}>No papers found for this researcher.</p>
            : <ul className={styles.paperList}>{recent.map((p) => <Paper key={p.id} p={p} lit={lit.includes(p.id)} />)}</ul>)}
        </section>
      </div>
      {drafting && <DraftEmail key={researcher.id} open researcherId={researcher.id} name={researcher.name} university={researcher.institution.name} publications={detail ? [...detail.recentPublications, ...detail.topPublications] : []} topic={content.currentResearch[0]} onClose={() => setDrafting(false)} />}
    </article>
  );
}
