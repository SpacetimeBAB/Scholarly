// The shared frame for the Privacy Policy and Terms: title, draft notice, table of contents and sections.
import { CONTACT, OPERATOR } from './facts';
import LegalLinks from './LegalLinks';
import styles from './Legal.module.css';

export type Section = { id: string; title: string; body: React.ReactNode };

// A fact we don't have yet, shown highlighted so it can't be missed.
export function Fact({ value, missing }: { value: string; missing: string }) {
  return value ? <>{value}</> : <mark className={styles.blank}>[{missing}]</mark>;
}

// Who is behind Scholarly, worded the same way on both pages.
export const Operator = () => (
  <>
    <Fact value={OPERATOR.name} missing="operator's full name" />, together with <Fact value={OPERATOR.guardian} missing="parent or guardian's full name" /> as parent or guardian, in <Fact value={OPERATOR.state} missing="state" />, United States
  </>
);

export const Email = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

export default function LegalPage({ title, summary, sections }: { title: string; summary: React.ReactNode; sections: Section[] }) {
  const draft = !OPERATOR.name || !OPERATOR.guardian || !OPERATOR.state || !OPERATOR.effective; // no effective date until the drafts are approved
  return (
    <main className={styles.page}>
      {/* Title and the short version */}
      <header className={styles.header}>
        <h1>{title}</h1>
        <p className={styles.date}>Effective <Fact value={OPERATOR.effective} missing="effective date" /></p>
        {draft && <p className={styles.draft} role="note">Draft. Not in effect yet.</p>}
        <div className={styles.summary}>{summary}</div>
      </header>
      {/* Jump links to each section */}
      <nav className={styles.contents} aria-label="On this page">
        <ol>{sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}</ol>
      </nav>
      {/* The full text: one white panel split by hairlines */}
      <article className={`panel ${styles.body}`}>
        {sections.map((s, i) => (
          <section key={s.id} id={s.id} className={styles.section}>
            {i > 0 && <hr className="divider" />}
            <div className={styles.text}>
              <h2>{s.title}</h2>
              {s.body}
            </div>
          </section>
        ))}
      </article>
      <LegalLinks />
    </main>
  );
}
