'use client';

// PersonRow: one person on a project. Links to their profile when we are sure who they are; otherwise it
// lists the profiles with their name at that university, so the student chooses instead of us guessing.
import Link from 'next/link';
import { useId, useState } from 'react';
import type { ProjectPerson } from '../../lib/projects/types';
import { initials } from '../researchers/helpers';
import styles from '../researchers/Researchers.module.css';
import own from './Project.module.css';

const profile = (id: string, name: string) => `/researchers?${new URLSearchParams({ person: id, name })}`;
const search = (name: string) => `/researchers?${new URLSearchParams({ name })}`;

export default function PersonRow({ person }: { person: ProjectPerson }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const count = person.matches.length;

  // What every kind of row shows: initials, name, role and what a click does
  const row = (action: string) => (
    <>
      <span className={own.avatar} aria-hidden="true">{initials(person.name)}</span>
      <span className={own.who}><span className={styles.paperTitle}>{person.name}</span><span className={own.role}>{person.lead ? 'Lead' : 'Team'}</span></span>
      <span className={own.go}>{action}</span>
    </>
  );

  if (person.researcherId) return <li><Link href={profile(person.researcherId, person.name)} className={own.person}>{row('View profile →')}</Link></li>;
  // No profile to choose from: the name search, as before
  if (count === 0) return <li><Link href={search(person.name)} className={own.person}>{row('Find profile →')}</Link></li>;

  return (
    <li>
      <button type="button" className={own.person} aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)}>
        {row(`${count} ${count === 1 ? 'match' : 'matches'} ${open ? '▴' : '▾'}`)}
      </button>
      {/* The possible profiles, told apart by field and paper count */}
      <div id={listId} className={own.matches} hidden={!open}>
        <p className={own.unsure}>We can’t tell for sure which profile is this person.</p>
        <ul className={styles.paperList}>
          {person.matches.map((match) => (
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
