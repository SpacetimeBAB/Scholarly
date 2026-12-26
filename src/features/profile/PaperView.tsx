// PaperView: the finished paper, read-only. Used by the publish animation, the PDF download and the share link.
/* eslint-disable @next/next/no-img-element -- pictures are data URLs, which next/image can't optimise */
import MapArc from '../../ui/MapArc';
import type { Figure, Profile, Project } from '../../storage/profile';
import { titleOf } from './latex';
import PrintFooter from './PrintFooter';
import styles from './Profile.module.css';

function Entry({ project, number }: { project: Project; number: number }) {
  return <div className={styles.keep}><h3>1.{number} {project.name}</h3><p className={styles.prose}>{project.summary}</p></div>;
}

// Wraps the paper for printing, giving every page its own top and bottom margin.
export function PrintSheet({ children }: { children: React.ReactNode }) {
  return (
    <table className={styles.printSheet} role="presentation">
      <thead><tr><td><div className={styles.printSpace} /></td></tr></thead>
      <tbody><tr><td>
        {/* The black Scholarly mark at the top of the first printed page */}
        <div className={styles.printMark}><MapArc size={36} /></div>
        {children}
        <PrintFooter />
      </td></tr></tbody>
      <tfoot><tr><td><div className={styles.printSpace} /></td></tr></tfoot>
    </table>
  );
}

export default function PaperView({ profile, figures }: { profile: Profile; figures: Figure[] }) {
  const published = profile.published;
  const schools = profile.affiliations.filter((a) => a.school.trim() || a.detail.trim());
  const projects = profile.projects.filter((p) => p.name.trim() || p.summary.trim());
  const references = profile.references.filter((r) => r.text.trim());

  return (
    <article className={`${styles.paper} ${styles.view}`}>
      <p className={styles.stamp}>
        Scholarly preprint · Student profile
        {published && ` · v${published.version}, ${new Date(published.at).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}`}
      </p>
      <h1 className={styles.title}>{titleOf(profile)}</h1>
      <p className={styles.author}>{profile.name}{schools.length > 0 && <sup>{schools.map((_, i) => i + 1).join(',')}</sup>}</p>
      <ul className={styles.affiliations}>
        {schools.map((a, i) => <li key={a.id}><sup>{i + 1}</sup>{[a.school, a.detail].filter((v) => v.trim()).join(' · ')}</li>)}
      </ul>
      <hr className="divider" />
      <section className={styles.abstract}>
        <h2>Abstract</h2>
        <p className={styles.prose}>{profile.abstract}</p>
        {profile.keywords.length > 0 && <p className={styles.keywords}><b>Keywords:</b> {profile.keywords.join(', ')}</p>}
      </section>
      <hr className="divider" />
      {(profile.skills.length > 0 || projects.length > 0) && (
        <section>
          {/* The heading, skills and first project stay on one page */}
          <div className={styles.keep}>
            <h2>1. Skills, tools and projects</h2>
            {profile.skills.length > 0 && <p>{profile.skills.join(' · ')}</p>}
            {projects[0] && <Entry project={projects[0]} number={1} />}
          </div>
          {projects.slice(1).map((p, i) => <Entry key={p.id} project={p} number={i + 2} />)}
        </section>
      )}
      {figures.length > 0 && (
        <section>
          <h2>2. Figures</h2>
          <div className={styles.figures}>
            {figures.map((f, i) => (
              <figure key={f.id}>
                <img src={f.image} alt={f.caption || `Figure ${i + 1}`} />
                <figcaption><b>Figure {i + 1}.</b> {f.caption}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      {references.length > 0 && (
        <section>
          <h2>References</h2>
          <ol className={styles.references}>
            {references.map((r, i) => <li key={r.id}><span>[{i + 1}]</span><p className={styles.prose}>{r.kind === 'class' ? 'Coursework: ' : ''}{r.text}</p></li>)}
          </ol>
        </section>
      )}
    </article>
  );
}
