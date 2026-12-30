// The list of free guides, set like a table of contents. Public, no account needed.
import Link from 'next/link';
import { publicPageMeta } from '../../../lib/seo/site';
import { GUIDES, guidePath } from '../../../features/guides/guides';
import LegalLinks from '../../../features/legal/LegalLinks';
import styles from '../../../features/guides/Guide.module.css';

export const metadata = publicPageMeta({ title: 'Free guides for student researchers', description: 'Free, sourced guides for high school students who want to get into research, written by a student who did it.', path: '/guides' });

export default function GuidesPage() {
  return (
    <main className={styles.root}>
      <div className={styles.page}>
        <header className={styles.head}>
          <p className={styles.meta}><span>Scholarly</span><span>Free guides</span></p>
          <h1 className={styles.title}>How to get into research, from a student who did</h1>
        </header>
        <ol className={styles.list} aria-label="Guides">
          {GUIDES.map((g) => (
            <li key={g.slug}>
              <Link href={guidePath(g.slug)}>
                <span className={styles.listNo}>No. {String(g.number).padStart(2, '0')}</span>
                <div>
                  <h2>{g.title}</h2>
                  <p>{g.answer}</p>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      </div>
      <LegalLinks />
    </main>
  );
}
