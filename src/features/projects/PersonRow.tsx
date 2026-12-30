'use client';

// PersonRow: one person on a project. Their profile is looked up when the name is clicked: it opens if we are
// sure who they are; otherwise the row lists the profiles with their name at that university, so the student
// chooses instead of us guessing.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import type { PersonLookup, ProjectPerson } from '../../lib/projects/types';
import { localReset } from '../../lib/resetTime';
import { initials } from '../researchers/helpers';
import styles from '../researchers/Researchers.module.css';
import own from './Project.module.css';

const profile = (id: string, name: string) => `/researchers?${new URLSearchParams({ person: id, name })}`;
const search = (name: string) => `/researchers?${new URLSearchParams({ name })}`;

// Answers already found, kept while the app stays open, so going back and clicking again is instant
const found = new Map<string, PersonLookup>();
let latest = ''; // the name clicked last: only its answer may open a page

export default function PersonRow({ project, index, person }: { project: string; index: number; person: ProjectPerson }) {
  const router = useRouter();
  const key = `${project}/${index}`;
  const [result, setResult] = useState<PersonLookup | null>(() => found.get(key) ?? null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [problem, setProblem] = useState(''); // why the last lookup failed, in the server's words
  const [open, setOpen] = useState(false);
  const request = useRef<AbortController | null>(null);
  const listId = useId();
  const count = result?.matches.length ?? 0;

  // Leaving the page drops a lookup still on its way, so it can't pull the student back
  useEffect(() => () => request.current?.abort(), []);

  // What every kind of row shows: initials, name, role and what a click does
  const row = (action: string) => (
    <>
      <span className={own.avatar} aria-hidden="true">{initials(person.name)}</span>
      <span className={own.who}><span className={styles.paperTitle}>{person.name}</span><span className={own.role}>{person.lead ? 'Lead' : 'Team'}</span></span>
      <span className={own.go} aria-live="polite">{action}</span>
    </>
  );

  // Looks the person up, then does what the answer allows: open the profile, list the choices, or search the name
  const lookUp = async () => {
    if (status === 'loading') return;
    latest = key;
    const controller = new AbortController();
    request.current = controller;
    setStatus('loading');
    setProblem('');
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(project)}/people/${index}`, { signal: controller.signal });
      if (!response.ok) {
        const failure = await response.json().catch(() => null) as { error?: string } | null;
        setProblem(localReset(failure?.error ?? ''));
        throw new Error();
      }
      const data = await response.json() as PersonLookup;
      found.set(key, data);
      setResult(data);
      setStatus('idle');
      if (data.matches.length) setOpen(true);
      else if (latest === key) router.push(data.researcherId ? profile(data.researcherId, person.name) : search(person.name));
    } catch {
      if (!controller.signal.aborted) setStatus('failed');
    }
  };

  if (result?.researcherId) return <li><Link href={profile(result.researcherId, person.name)} className={own.person}>{row('View profile →')}</Link></li>;
  // Nothing to look up, or nothing found: the name search, as before
  if (!person.lookup || (result && count === 0)) return <li><Link href={search(person.name)} className={own.person}>{row('Find profile →')}</Link></li>;

  if (!result) {
    return (
      <li>
        <button type="button" className={own.person} aria-busy={status === 'loading'} aria-disabled={status === 'loading'} onClick={lookUp}>
          {row(status === 'loading' ? 'Looking up…' : status === 'failed' ? 'Try again' : 'Find profile →')}
        </button>
        {status === 'failed' && (
          <p role="alert" className={own.failed}>{problem || 'Couldn’t look up this profile.'} <Link href={search(person.name)} className={styles.textLink}>Search by name</Link></p>
        )}
      </li>
    );
  }

  return (
    <li>
      <button type="button" className={own.person} aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)}>
        {row(`${count} ${count === 1 ? 'match' : 'matches'} ${open ? '▴' : '▾'}`)}
      </button>
      {/* The possible profiles, told apart by field and paper count */}
      <div id={listId} className={own.matches} hidden={!open}>
        <p className={own.unsure}>We can’t tell for sure which profile is this person.</p>
        <ul className={styles.paperList}>
          {result.matches.map((match) => (
            <li key={match.id}>
              <Link href={profile(match.id, match.name)} className={own.match}>
                <span className={own.who}>
                  <span className={styles.paperTitle}>{match.name}</span>
                  <span className={own.role}>{[match.field || 'Field not listed', `${match.works.toLocaleString('en-US')} ${match.works === 1 ? 'paper' : 'papers'}`].join(' · ')}</span>
                </span>
                <span className={own.go} aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href={search(person.name)} className={styles.textLink}>None of these? Search by name</Link>
      </div>
    </li>
  );
}
