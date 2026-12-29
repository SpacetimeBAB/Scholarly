// SharedPaper: what a share link shows (both /@name and /p/<token>), read-only.
import Link from 'next/link';
import PaperView, { PrintSheet } from './PaperView';
import { cleanShared } from './shared';
import styles from './Profile.module.css';

// Both kinds of link are hidden from search engines and never passed on as a referrer.
// Shared student profiles: hidden from search engines, and link previews say nothing about the student.
export const SHARED_METADATA = {
  title: 'Student preprint',
  description: 'A preprint written by a student on Scholarly.',
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer' as const,
  alternates: { canonical: null },
  openGraph: { title: 'Student preprint · Scholarly', description: 'A preprint written by a student on Scholarly.', url: undefined },
  twitter: { title: 'Student preprint · Scholarly', description: 'A preprint written by a student on Scholarly.' },
};

export default function SharedPaper({ data, failed, limited }: { data: unknown; failed: boolean; limited?: boolean }) {
  const paper = data ? cleanShared(data) : null;
  return (
    <main className={styles.page}>
      {paper && !('problem' in paper)
        ? <PrintSheet><PaperView profile={paper.profile} figures={paper.figures} /></PrintSheet>
        : <p className={styles.gone}>{limited ? 'Too many tries. Wait a bit, then try again.'
          : failed ? 'This paper couldn’t be loaded. Try again in a moment.'
          : 'This paper isn’t available. The link may have been turned off.'}</p>}
      {/* Says who wrote it, and how to report it */}
      {paper && !('problem' in paper) && <p className={`${styles.gone} ${styles.madeWith}`}>Written by a student and not checked by Scholarly. Report this page: <a href="mailto:help@bescholarly.org">help@bescholarly.org</a></p>}
      <p className={`${styles.gone} ${styles.madeWith}`}><Link href="/">Made with Scholarly</Link></p>
    </main>
  );
}
