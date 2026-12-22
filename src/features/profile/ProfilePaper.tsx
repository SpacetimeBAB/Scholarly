'use client';

// ProfilePaper: the student's profile, written as a preprint they fill in and publish.
import { useState, useSyncExternalStore } from 'react';
import { usePreferences } from '../../storage/usePreferences';
import {
  clearProfile, emptyProfile, getFigures, getProfile, hasContactDetails, missingForPublish, publish, signature,
  subscribeProfile, updateProfile, type Figure, type Profile, type Reference,
} from '../../storage/profile';
import Modal from '../../ui/Modal';
import Blank from './Blank';
import Figures from './Figures';
import { titleOf, toLatex } from './latex';
import PublishFlight from './PublishFlight';
import Tags from './Tags';
import styles from './Profile.module.css';

const SERVER_PROFILE = emptyProfile();
const NO_FIGURES: Figure[] = [];
const MISSING_LABELS = { field: 'your field', name: 'your name', goal: 'what you research', abstract: 'your abstract' };
const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });

// Unwritten lines of the paper, drawn as redacted bars like the homepage; they disappear as the student writes.
function Unwritten({ written, target }: { written: number; target: string }) {
  const lines = Math.max(0, 4 - Math.ceil(written / 80));
  return (
    <label htmlFor={target} className={styles.unwritten} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => <span key={i} />)}
    </label>
  );
}

export default function ProfilePaper() {
  const profile = useSyncExternalStore(subscribeProfile, getProfile, () => SERVER_PROFILE);
  const figures = useSyncExternalStore(subscribeProfile, getFigures, () => NO_FIGURES);
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const interests = usePreferences().interests;
  const [notice, setNotice] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  const [flying, setFlying] = useState(false);
  const [dialog, setDialog] = useState<'published' | 'clear' | null>(null);

  // Saves every keystroke on this device.
  function edit(change: Partial<Profile>) {
    setNotice('');
    try { updateProfile((p) => ({ ...p, ...change })); setSaveFailed(false); } catch { setSaveFailed(true); }
  }
  // Helpers for the repeating rows (schools, projects, references)
  function setRow<K extends 'affiliations' | 'projects' | 'references'>(key: K, id: string, change: Partial<Profile[K][number]>) {
    edit({ [key]: profile[key].map((row) => (row.id === id ? { ...row, ...change } : row)) } as Partial<Profile>);
  }
  const without = <T extends { id: string }>(list: T[], id: string) => list.filter((row) => row.id !== id);
  const addReference = (kind: Reference['kind']) => edit({ references: [...profile.references, { id: crypto.randomUUID(), kind, text: '' }] });

  const published = profile.published;
  const changed = published !== null && published.signature !== signature(profile, figures);

  // Checks the paper is complete and safe, then sends it off.
  function submit() {
    const missing = missingForPublish(profile);
    if (missing.length) {
      setNotice(`Fill in ${missing.map((key) => MISSING_LABELS[key]).join(', ')} first.`);
      document.getElementById(`profile-${missing[0]}`)?.focus();
      return;
    }
    if (hasContactDetails(profile, figures)) {
      setNotice('Take out email addresses and phone numbers before publishing. It keeps you safe.');
      return;
    }
    try {
      updateProfile((p) => publish(p, figures));
    } catch {
      setSaveFailed(true);
      return;
    }
    setNotice('');
    setFlying(true);
  }

  async function copyLatex() {
    try {
      await navigator.clipboard.writeText(toLatex(profile, figures));
      setNotice('LaTeX copied. Paste it into Overleaf.');
    } catch {
      setNotice('Your browser blocked copying.');
    }
  }

  if (!hydrated) return <main className={styles.page} aria-busy="true" />;

  return (
    <main className={styles.page}>
      <article className={`${styles.paper} ${flying ? styles.sending : ''}`} aria-label="Your profile paper">
        <p className={styles.stamp}>
          Scholarly preprint · Student profile · {published ? `v${published.version}, ${longDate(published.at)}` : 'Draft'}
        </p>

        {/* Title: the three blanks that say who the student is */}
        <h1 className={styles.title}>
          Aspiring <Blank id="profile-field" label="Your field" value={profile.field} placeholder="your field" maxLength={40} onChange={(field) => edit({ field })} /> Researcher:{' '}
          <Blank id="profile-name" label="Your name" value={profile.name} placeholder="your name" maxLength={60} onChange={(name) => edit({ name })} /> researches{' '}
          <Blank id="profile-goal" label="What you research" value={profile.goal} placeholder="your research goal" maxLength={120} onChange={(goal) => edit({ goal })} />
        </h1>

        {/* Author line and education, numbered like affiliations */}
        <p className={styles.author}>
          <Blank label="Author name" value={profile.name} placeholder="your name" maxLength={60} onChange={(name) => edit({ name })} />
          <sup>{profile.affiliations.map((_, i) => i + 1).join(',')}</sup>
        </p>
        <ul className={styles.affiliations}>
          {profile.affiliations.map((a, i) => (
            <li key={a.id}>
              <sup>{i + 1}</sup>
              <Blank label={`School or program ${i + 1}`} value={a.school} placeholder="school or program" maxLength={80} onChange={(school) => setRow('affiliations', a.id, { school })} />
              <Blank label={`Year or role at school ${i + 1}`} value={a.detail} placeholder="class of… / what you did there" maxLength={80} onChange={(detail) => setRow('affiliations', a.id, { detail })} />
              {profile.affiliations.length > 1 && <button type="button" className={styles.x} aria-label={`Remove school ${i + 1}`} onClick={() => edit({ affiliations: without(profile.affiliations, a.id) })}>×</button>}
            </li>
          ))}
        </ul>
        {profile.affiliations.length < 5 && (
          <p className={styles.center}><button type="button" className={styles.add} onClick={() => edit({ affiliations: [...profile.affiliations, { id: crypto.randomUUID(), school: '', detail: '' }] })}>+ Add education</button></p>
        )}

        <hr className="divider" />
        <section className={styles.abstract}>
          <h2>Abstract</h2>
          <Blank block id="profile-abstract" label="Abstract" value={profile.abstract} maxLength={2000} onChange={(abstract) => edit({ abstract })}
            placeholder="Introduce yourself: who you are, what you’re curious about, and what you hope to do next." />
          <Unwritten written={profile.abstract.length} target="profile-abstract" />
          <h3>Keywords</h3>
          <Tags items={profile.keywords} onChange={(keywords) => edit({ keywords })} addLabel="Add keyword" suggestions={interests.map((i) => i.label)} />
        </section>
        <hr className="divider" />

        <section>
          <h2>1. Skills, tools and projects</h2>
          <Tags items={profile.skills} onChange={(skills) => edit({ skills })} addLabel="Add skill or tool" />
          {profile.projects.map((p, i) => (
            <div key={p.id} className={styles.project}>
              <h3>1.{i + 1} <Blank label={`Project ${i + 1} name`} value={p.name} placeholder="project name" maxLength={80} onChange={(name) => setRow('projects', p.id, { name })} /></h3>
              <Blank block label={`Project ${i + 1} description`} value={p.summary} placeholder="What you made or tested, and what you learned." maxLength={600} onChange={(summary) => setRow('projects', p.id, { summary })} />
              <button type="button" className={styles.remove} onClick={() => edit({ projects: without(profile.projects, p.id) })}>Remove project {i + 1}</button>
            </div>
          ))}
          {profile.projects.length < 6 && <button type="button" className={styles.add} onClick={() => edit({ projects: [...profile.projects, { id: crypto.randomUUID(), name: '', summary: '' }] })}>+ Add a project</button>}
        </section>

        <section>
          <h2>2. Figures</h2>
          <Figures figures={figures} />
        </section>

        {/* Works cited: classes and reading that inspired the student */}
        <section>
          <h2>References</h2>
          <ol className={styles.references}>
            {profile.references.map((r, i) => (
              <li key={r.id}>
                <span>[{i + 1}]</span>
                <Blank block label={`Reference ${i + 1}`} value={r.text} maxLength={300} onChange={(text) => setRow('references', r.id, { text })}
                  placeholder={r.kind === 'class' ? 'A class: its name, where you took it, and why it stuck with you.' : 'A paper or book: authors, title, year, and what it changed for you.'} />
                <button type="button" className={styles.x} aria-label={`Remove reference ${i + 1}`} onClick={() => edit({ references: without(profile.references, r.id) })}>×</button>
              </li>
            ))}
          </ol>
          {profile.references.length < 12 && (
            <p className={styles.addRow}>
              <button type="button" className={styles.add} onClick={() => addReference('class')}>+ A class that inspired me</button>
              <button type="button" className={styles.add} onClick={() => addReference('reading')}>+ A paper or book I’ve read</button>
            </p>
          )}
        </section>

        {/* Bottom bar: save state, export and publish */}
        <div className={styles.foot}>
          <p role="status">
            {saveFailed ? <span className={styles.error}>This browser couldn’t save your changes.</span>
              : notice || (changed ? 'You have changes that aren’t published yet.' : 'Saved on this device. Only you can see it.')}
          </p>
          <button type="button" className={styles.ghost} onClick={() => setDialog('clear')}>Start over</button>
          <button type="button" className={styles.ghost} onClick={() => void copyLatex()}>Copy LaTeX</button>
          <button type="button" className={styles.primary} disabled={flying || (published !== null && !changed)} onClick={submit}>
            {published === null ? 'Publish' : changed ? `Publish v${published.version + 1}` : 'Published'}
          </button>
        </div>
      </article>

      {flying && <PublishFlight title={titleOf(profile)} onDone={() => { setFlying(false); setDialog('published'); }} />}

      <Modal open={dialog !== null} title={dialog === 'clear' ? 'Start over' : 'Published'} onClose={() => setDialog(null)}>
        <div className={styles.dialog}>
          {dialog === 'clear' ? (
            <>
              <h2>Delete this paper?</h2>
              <p>Everything you wrote and your pictures will be removed from this device. This can’t be undone.</p>
              <div>
                <button type="button" className={styles.ghost} onClick={() => setDialog(null)}>Keep it</button>
                <button type="button" className={styles.primary} onClick={() => { clearProfile(); setNotice(''); setDialog(null); }}>Delete paper</button>
              </div>
            </>
          ) : (
            <>
              <h2>{published?.version === 1 ? 'You published your first paper.' : `Version ${published?.version} is published.`}</h2>
              <p>For now it’s saved on this device and only you can see it. You can keep editing and publish new versions any time.</p>
              <div><button type="button" className={styles.primary} onClick={() => setDialog(null)}>Back to my paper</button></div>
            </>
          )}
        </div>
      </Modal>
    </main>
  );
}
