'use client';

// ProjectPage: one research project in the researcher profile's look: the goal, where it happens and who is on it.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { decodeGeohash, distanceInKilometers } from '../../lib/recommendations/geohash';
import type { ProjectDetail, ProjectPerson } from '../../lib/projects/types';
import { usePreferences } from '../../storage/usePreferences';
import { initials, miles } from '../researchers/helpers';
import dash from '../dashboard/Dashboard.module.css';
import styles from '../researchers/Researchers.module.css';
import own from './Project.module.css';
import Publications from './Publications';

// Where a person's name leads: their profile when we know who they are, else the name search filled in with their name.
const profileHref = (person: ProjectPerson) => `/researchers?${new URLSearchParams(person.researcherId ? { person: person.researcherId, name: person.name } : { name: person.name })}`;

export default function ProjectPage({ id }: { id: string }) {
  const prefs = usePreferences();
  const [loaded, setLoaded] = useState<{ project: ProjectDetail | null; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [whole, setWhole] = useState(false); // the rest of a long summary

  // Fetches the project
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/projects/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => null) as (ProjectDetail & { error?: string }) | null;
        if (!response.ok || !data) throw new Error(data?.error ?? 'Could not load this project.');
        setLoaded({ project: data, error: null });
      })
      .catch((e: unknown) => { if (!controller.signal.aborted) setLoaded({ project: null, error: e instanceof Error ? e.message : 'Could not load this project.' }); });
    return () => controller.abort();
  }, [id, attempt]);

  const project = loaded?.project ?? null;
  // The distance is worked out here from the student's coarse area.
  const d = project && project.latitude !== null && project.longitude !== null && prefs.location
    ? miles(distanceInKilometers(decodeGeohash(prefs.location.geohash), { latitude: project.latitude, longitude: project.longitude }))
    : null;
  // Opens the Researchers map on the grant's university.
  const onMap = project && project.latitude !== null && project.longitude !== null
    ? `/researchers?${new URLSearchParams({ university: project.institution, lat: String(project.latitude), lng: String(project.longitude) })}`
    : null;

  return (
    <main className={dash.page}>
      <p className={own.back}><Link className={styles.textLink} href="/dashboard">← Back to Nearby research</Link></p>
      <div className={`panel ${styles.panel}`}>
        {loaded?.error && <p role="alert" className={`${styles.pad} ${styles.error}`}>{loaded.error} <button type="button" className={styles.linkButton} onClick={() => { setLoaded(null); setAttempt((a) => a + 1); }}>Try again</button></p>}
        {!loaded && <ul className={`${styles.pad} ${styles.list}`} aria-busy="true" aria-label="Loading project">{[0, 1, 2].map((n) => <li key={n} className={styles.skeleton} />)}</ul>}
        {project && (
          // The same wrapper as a researcher profile, so the two columns stack on narrow screens
          <div className={styles.profileCol}>
          <article className={styles.profile} aria-labelledby="project-title">
            {/* Header: the grant title, where it is and where the information comes from */}
            <header className={styles.profileHead}>
              <div className={styles.identity}>
                <h1 id="project-title" className={`${styles.profileName} ${own.title}`}>{project.title}</h1>
                <p className={styles.uni}>{project.institution}{d !== null && ` · ${d} mi away`}</p>
                <p className={styles.badge}>{project.active ? 'Active' : 'Finished'} {project.source} grant{project.ends && ` · ${project.active ? 'runs until' : 'ended'} ${project.ends}`}</p>
                <div className={styles.actions}>
                  {onMap && <Link className={own.mapButton} href={onMap}>Show on map →</Link>}
                  <a className={styles.outline} href={project.url} target="_blank" rel="noopener noreferrer">Official {project.source} page</a>
                </div>
              </div>
            </header>

            <div className={styles.profileGrid}>
              <div className={styles.column}>
                {/* The people on the project, each opening their profile */}
                <section>
                  <h2 className={styles.sub}>People working on it</h2>
                  <ul className={styles.paperList}>
                    {project.people.map((person) => (
                      <li key={person.name}>
                        <Link href={profileHref(person)} className={own.person}>
                          <span className={own.avatar} aria-hidden="true">{initials(person.name)}</span>
                          <span><span className={styles.paperTitle}>{person.name}</span><span className={own.role}>{person.lead ? 'Lead' : 'Team'}</span></span>
                          <span className={own.go}>{person.researcherId ? 'View profile →' : 'Find profile →'}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
                <section className={styles.locationCard}>
                  {/* Decorative street pattern, not a real map */}
                  {onMap
                    ? <Link className={`${styles.mapArt} ${own.art}`} href={onMap} aria-label={`Show ${project.institution} on the map`}><span /></Link>
                    : <div className={styles.mapArt} aria-hidden="true"><span /></div>}
                  <div className={own.where}>
                    <p className={styles.body}><strong>{project.institution}</strong></p>
                    <p className={styles.meta}>{[[project.city, project.state].filter(Boolean).join(', '), d !== null && `${d} mi from ${prefs.location!.label}`].filter(Boolean).join(' · ')}</p>
                  </div>
                </section>
              </div>
              <div className={styles.column}>
                {/* The grant's own summary: the opening paragraph first, the rest on request */}
                <section>
                  <h2 className={styles.sub}>Summary and goal</h2>
                  {project.summary.length === 0
                    ? <p className={styles.muted}>No summary was published for this grant.</p>
                    : <div className={own.summary}>{(whole ? project.summary : project.summary.slice(0, 1)).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>}
                  {project.summary.length > 1 && <button type="button" className={styles.textLink} aria-expanded={whole} onClick={() => setWhole((w) => !w)}>{whole ? 'Show less' : 'Read the full summary'}</button>}
                </section>
                <Publications id={project.id} source={project.source} />
              </div>
            </div>
          </article>
          </div>
        )}
      </div>
    </main>
  );
}
