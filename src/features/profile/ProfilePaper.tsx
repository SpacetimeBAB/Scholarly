'use client';

// ProfilePaper: the student's profile, written as a preprint they fill in and publish.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePreferences } from '../../storage/usePreferences';
import {
  claimPaper, clearProfile, declinePaper, emptyProfile, getFigures, getProfile, hasContactDetails, missingForPublish, paperToClaim,
  publish, setOwner, signature, subscribeProfile, updateProfile, type Figure, type Profile, type Reference,
} from '../../storage/profile';
import PaperLaunch from '../../ui/earth/PaperLaunch';
import Modal from '../../ui/Modal';
import { useSync } from '../account/syncStore';
import Blank from './Blank';
import ChangePassword from './ChangePassword';
import ChoosePaper from './ChoosePaper';
import DeleteAccount from './DeleteAccount';
import Figures from './Figures';
import { titleOf, toLatex } from './latex';
import PaperView, { PrintSheet } from './PaperView';
import ShareDialog, { shareRequest } from './ShareDialog';
import Tags from './Tags';
import { vocabularyKey } from '../home/vocabulary';
import { recordProgress } from '../../storage/progress';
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

function Editor() {
  const profile = useSyncExternalStore(subscribeProfile, getProfile, () => SERVER_PROFILE);
  const figures = useSyncExternalStore(subscribeProfile, getFigures, () => NO_FIGURES);
  const interests = usePreferences().interests;
  const { account, paper: saving } = useSync();
  const [notice, setNotice] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  const [launch, setLaunch] = useState<{ from: DOMRect } | null>(null); // set while the publish animation plays
  const [dialog, setDialog] = useState<'published' | 'clear' | 'share' | null>(null);
  const [shareUpdated, setShareUpdated] = useState(false); // true once publishing has refreshed a share link
  const sheet = useRef<HTMLElement>(null);

  // Saves every keystroke on this device; AccountSync then copies it to the account.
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

  // Says where the draft is saved right now.
  const where = !account || saving === 'failed' ? 'Saved on this device.' : saving === 'saving' ? 'Saving to your account…' : 'Saved to your account.';
  const savedWhere = `${where} Private unless you share it.`;

  // Checks the paper is complete and safe, then sends it off.
  function submit() {
    const missing = missingForPublish(profile);
    if (missing.length) {
      setNotice(`Fill in ${missing.map((key) => MISSING_LABELS[key]).join(', ')} first.`);
      document.getElementById(`profile-${missing[0]}`)?.focus();
      return;
    }
    if (hasContactDetails(profile, figures)) {
      setNotice('Take out email addresses, phone numbers, social handles and street addresses before publishing. It keeps you safe.');
      return;
    }
    try {
      updateProfile((p) => publish(p, figures));
    } catch {
      setSaveFailed(true);
      return;
    }
    recordProgress('publish', 'profile', vocabularyKey(profile.field));
    setNotice('');
    setShareUpdated(false);
    setLaunch({ from: sheet.current!.getBoundingClientRect() });
    void refreshShared();
  }

  // If a share link is on, publishing also updates what it shows.
  async function refreshShared() {
    const current = await shareRequest('GET');
    if (current.status === 'signedOut' || (current.status === 'ready' && !current.token)) return;
    // A failed check counts as a failure too: a link may be on and still showing the old version.
    const updated = current.status === 'ready' ? await shareRequest('POST', { profile: getProfile(), figures, updateOnly: true }) : current;
    if (updated.status !== 'ready') setNotice('Couldn’t update your share link. It may still show the old version. Open Share to check it.');
    else if (updated.token) setShareUpdated(true);
  }

  async function copyLatex() {
    try {
      await navigator.clipboard.writeText(toLatex(profile, figures));
      setNotice('LaTeX copied. Paste it into Overleaf.');
    } catch {
      setNotice('Your browser blocked copying.');
    }
  }

  return (
    <main className={styles.page}>
      <article ref={sheet} className={`${styles.paper} ${styles.editor}`} aria-label="Your profile paper">
        <p className={styles.stamp}>
          Scholarly preprint · Student profile · {published ? `v${published.version}, ${longDate(published.at)}` : 'Draft'}
        </p>

        {/* Title: the three blanks that say who the student is */}
        <h1 className={styles.title}>
          <span className={styles.titleLine}>
            Aspiring <Blank id="profile-field" label="Your field" value={profile.field} placeholder="your field" maxLength={40} onChange={(field) => edit({ field })} />{'\u00a0'}Researcher:
          </span>{' '}
          <span className={styles.titleLine}>
            <Blank id="profile-name" label="Your name" value={profile.name} placeholder="your name" maxLength={60} onChange={(name) => edit({ name })} />{'\u00a0'}researches{' '}
            <Blank id="profile-goal" label="What you research" value={profile.goal} placeholder="your research goal" maxLength={120} onChange={(goal) => edit({ goal })} />
          </span>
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
              <span className={styles.school}>
              <Blank label={`School or program ${i + 1}`} value={a.school} placeholder="school or program" maxLength={80} onChange={(school) => setRow('affiliations', a.id, { school })} />
              <Blank label={`Year or role at school ${i + 1}`} value={a.detail} placeholder="class of… / what you did there" maxLength={80} onChange={(detail) => setRow('affiliations', a.id, { detail })} />
              </span>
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
              : notice || (changed ? 'You have changes that aren’t published yet.' : savedWhere)}
            {account && saving === 'failed' && !saveFailed && <span className={styles.error}> Couldn’t save to your account. Your work is on this device and we’ll try again.</span>}
          </p>
          <button type="button" className={styles.ghost} onClick={() => window.print()}>Download PDF</button>
          <button type="button" className={styles.ghost} onClick={() => setDialog('share')}>Share</button>
          <button type="button" className={styles.primary} disabled={launch !== null || (published !== null && !changed)} onClick={submit}>
            {published === null ? 'Publish' : changed ? `Publish v${published.version + 1}` : 'Published'}
          </button>
        </div>
      </article>
      <div className={styles.extras}>
        <button type="button" onClick={() => void copyLatex()}>Copy as LaTeX</button>
        <button type="button" onClick={() => setDialog('clear')}>Start over</button>
      </div>
      <ChangePassword />
      <DeleteAccount />
      <div className={styles.navShade} aria-hidden="true" />

      {/* The clean copy that "Download PDF" prints */}
      <div className={styles.printOnly}><PrintSheet><PaperView profile={profile} figures={figures} /></PrintSheet></div>

      {/* The paper is sent off from the Earth */}
      {launch && <PaperLaunch from={launch.from} paper={<PaperView profile={profile} figures={figures} />} onDone={() => { setLaunch(null); setDialog('published'); }} />}

      <Modal open={dialog !== null} title={dialog === 'clear' ? 'Start over' : dialog === 'share' ? 'Share' : 'Published'} onClose={() => setDialog(null)}>
        {dialog === 'share' ? <ShareDialog profile={profile} figures={figures} ready={published !== null && !changed} onClose={() => setDialog(null)} /> : (
        <div className={styles.dialog}>
          {dialog === 'clear' ? (
            <>
              <h2>Delete this paper?</h2>
              <p>Everything you wrote and your pictures will be removed from {account ? 'your account and this device' : 'this device'}. This can’t be undone. A share link stays on until you turn it off under Share.</p>
              <div>
                <button type="button" className={styles.ghost} onClick={() => setDialog(null)}>Keep it</button>
                <button type="button" className={styles.primary} onClick={() => { clearProfile(); setNotice(''); setDialog(null); }}>Delete paper</button>
              </div>
            </>
          ) : (
            <>
              <h2>{published?.version === 1 ? 'You published your first paper.' : `Version ${published?.version} is published.`}</h2>
              <p>{shareUpdated
                ? 'Your share link now shows this version. You can keep editing and publish new versions any time.'
                : 'It’s private unless you share it. Download the PDF or make a share link to send it to professors. You can keep editing and publish new versions any time.'}</p>
              <div><button type="button" className={styles.primary} onClick={() => setDialog(null)}>Back to my paper</button></div>
            </>
          )}
        </div>
        )}
      </Modal>
    </main>
  );
}

// The profile is for signed-in students. Waits to know who that is (and for their saved paper) before showing one,
// so one student's never flashes up for another.
export default function ProfilePaper() {
  const router = useRouter();
  const wasSignedIn = useRef(false); // signing out here already leads home, so only newcomers are sent to log in
  const { account, paperReady } = useSync();
  const [answered, setAnswered] = useState<string | null>(null); // the account that has just answered
  const [problem, setProblem] = useState('');
  // A signed-out paper this account is being asked about
  const claim = account && paperReady && answered !== account ? paperToClaim(window.localStorage, account) : null;

  function answer(mine: boolean) {
    try {
      if (mine) claimPaper(window.localStorage, account!);
      else declinePaper(window.localStorage, account!);
    } catch {
      setProblem('This browser couldn’t save your answer.');
      return;
    }
    setOwner(account!); // rereads the paper
    setAnswered(account!);
    setProblem('');
  }

  // Signed-out visitors log in first, then come straight back.
  useEffect(() => {
    if (account) wasSignedIn.current = true;
    else if (account === null && !wasSignedIn.current) router.replace('/login?next=/profile');
  }, [account, router]);

  if (!account || !paperReady) return <main className={styles.page} aria-busy="true" />;

  return (
    <>
      {/* The key starts the editor fresh when the account changes */}
      <Editor key={account} />
      {/* Two different drafts (this device and the account): the student picks */}
      <ChoosePaper />
      <Modal open={claim !== null} title="Is this paper yours?">
        {claim && (
          <div className={styles.dialog}>
            <h2>Is this paper yours?</h2>
            <p>Someone wrote this on this device while signed out: “{titleOf(claim)}”</p>
            {problem && <p role="alert">{problem}</p>}
            <div>
              <button type="button" className={styles.ghost} onClick={() => answer(false)}>No, it isn’t</button>
              <button type="button" className={styles.primary} onClick={() => answer(true)}>Yes, it’s mine</button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
