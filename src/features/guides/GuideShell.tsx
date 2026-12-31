// The frame every guide shares, laid out like a printed handout: a metadata row, title, author line, abstract, numbered sections and references.
import Link from 'next/link';
import LegalLinks from '../legal/LegalLinks';
import { SITE_NAME, SITE_URL } from '../../lib/seo/site';
import GuideMotion from './GuideMotion';
import { formatDate, GUIDE_AUTHOR, guidePath, type GuideMeta } from './guides';
import styles from './Guide.module.css';

export type GuideReference = { author: string; title: string; year?: string; accessed: string; href: string; note: string };

// A numbered citation in the text, e.g. [1], that jumps to its reference
export const Cite = ({ n }: { n: number }) => <sup className={styles.cite}><a href={`#ref-${n}`} aria-label={`Reference ${n}`}>[{n}]</a></sup>;

// A section heading with its number, e.g. "§ 2  What to do"
export const SectionTitle = ({ id, n, children }: { id: string; n: number; children: React.ReactNode }) => (
  <h2 id={id} className={styles.h2} data-arrive><span className={styles.sec} aria-hidden="true">§&nbsp;{n}</span> {children}</h2>
);

// A passage with a remark beside it: in the right margin on wide screens, indented under it on phones
export const Row = ({ note, label, arrive = true, children }: { note?: React.ReactNode; label?: string; arrive?: boolean; children: React.ReactNode }) => (
  <div className={styles.row}>
    <div className={styles.main} data-arrive={arrive ? '' : undefined}>{children}</div>
    {note && <aside className={styles.note} data-arrive={arrive ? '' : undefined}><b>{label}</b> {note}</aside>}
  </div>
);

export default function GuideShell({ guide, references, children }: { guide: GuideMeta; references: GuideReference[]; children: React.ReactNode }) {
  // What search engines read: who wrote it, when, and where it lives (Article details)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.answer,
    datePublished: guide.published,
    dateModified: guide.updated,
    mainEntityOfPage: `${SITE_URL}${guidePath(guide.slug)}`,
    author: { '@type': 'Person', name: GUIDE_AUTHOR.name, url: `${SITE_URL}${GUIDE_AUTHOR.url}` },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
  };
  return (
    <main className={styles.root}>
      <GuideMotion />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <div className={styles.page}>
        {/* Header: hairline metadata row, title, author, abstract */}
        <header className={styles.head}>
          <p className={styles.meta}>
            <Link href="/guides">Guide No. {String(guide.number).padStart(2, '0')}</Link>
            <span>{guide.topic}</span>
            <time dateTime={guide.updated}>{formatDate(guide.updated)}</time>
            <span>{guide.minutes} min read</span>
          </p>
          <h1 className={styles.title}>{guide.title}</h1>
          <p className={styles.author}><Link href={GUIDE_AUTHOR.url}>{GUIDE_AUTHOR.name}</Link><span>Founder, {SITE_NAME}</span></p>
          <div className={styles.abstract}>
            <h2>Abstract</h2>
            <p>{guide.abstract}</p>
          </div>
        </header>

        {/* The numbered sections */}
        <article className={styles.article}>
          {children}

          {/* References: the pages the advice outside his own story comes from */}
          <section aria-labelledby="refs-h" className={styles.refs}>
            <h2 id="refs-h" className={styles.h2}>References</h2>
            <ol>
              {references.map((r, i) => (
                <li key={r.href} id={`ref-${i + 1}`} className={styles.ref}>
                  <span className={styles.refNo}>[{i + 1}]</span>
                  <span>{r.author}{r.year ? ` (${r.year})` : ''}. “{r.title}.” <a href={r.href} target="_blank" rel="noopener noreferrer">{r.href.replace(/^https:\/\//, '')}</a>. Accessed {formatDate(r.accessed)}. {r.note}</span>
                </li>
              ))}
            </ol>
          </section>
        </article>
      </div>
      <LegalLinks />
    </main>
  );
}
