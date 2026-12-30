// The frame every guide shares: title, author line, short answer, contents list, the article, sources, and the way into Scholarly.
import Image from 'next/image';
import Link from 'next/link';
import LegalLinks from '../legal/LegalLinks';
import { SITE_NAME, SITE_URL } from '../../lib/seo/site';
import GuideMotion from './GuideMotion';
import { formatDate, GUIDE_AUTHOR, guidePath, type GuideMeta } from './guides';
import styles from './Guide.module.css';

export type GuideSource = { label: string; href: string; note: string };

export default function GuideShell({ guide, contents, sources, children }: {
  guide: GuideMeta; contents: Array<{ id: string; title: string }>; sources: GuideSource[]; children: React.ReactNode;
}) {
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

      {/* Title, author line and the short answer */}
      <header className={styles.head}>
        <p className={styles.kind}><Link href="/guides">Free guide</Link></p>
        <h1 className={styles.title}>{guide.title}</h1>
        <p className={styles.byline}>
          <Image src="/images/about/founder.jpg" alt="" width={72} height={72} className={styles.avatar} />
          <span>By <Link href={GUIDE_AUTHOR.url}>{GUIDE_AUTHOR.name}</Link>, founder of Scholarly</span>
          <span aria-hidden="true">·</span>
          <span>Sources last checked <time dateTime={guide.updated}>{formatDate(guide.updated)}</time></span>
        </p>
        <p className={styles.answer} data-lit><strong>Short answer.</strong> {guide.answer}</p>
      </header>

      {/* Contents (beside the text on wide screens) and the article */}
      <div className={styles.layout}>
        <aside className={styles.rail}>
          <nav aria-label="In this guide" data-toc>
            <span className={styles.progress} data-progress aria-hidden="true" />
            <ol>{contents.map((c) => <li key={c.id}><a href={`#${c.id}`}>{c.title}</a></li>)}</ol>
          </nav>
        </aside>
        <article className={styles.article}>
          {children}

          {/* Where the advice comes from */}
          <section id="sources" className={styles.sources} aria-labelledby="sources-h">
            <h2 id="sources-h" className={styles.h2}>Where this advice comes from</h2>
            <p>The tips outside my own story come from these pages. I read each one, so you can too.</p>
            <ul>
              {sources.map((s) => <li key={s.href}><a href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a> {s.note}</li>)}
            </ul>
          </section>
        </article>
      </div>
      <LegalLinks />
    </main>
  );
}
