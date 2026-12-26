// SharedPaper: what a share link shows (both /@name and /p/<token>), read-only.
import Link from 'next/link';
import PaperView, { PrintSheet } from './PaperView';
import { cleanShared } from './shared';
import styles from './Profile.module.css';

// Both kinds of link are hidden from search engines and never passed on as a referrer.
export const SHARED_METADATA = { title: 'Student preprint · Scholarly', robots: { index: false, follow: false }, referrer: 'no-referrer' as const };

export default function SharedPaper({ data, failed, limited }: { data: unknown; failed: boolean; limited?: boolean }) {
  const paper = data ? cleanShared(data) : null;
  return (
    <main className={styles.page}>
      {paper && !('problem' in paper)
        ? <PrintSheet><PaperView profile={paper.profile} figures={paper.figures} /></PrintSheet>
        : <p className={styles.gone}>{limited ? 'Too many tries. Wait a bit, then try again.'
          : failed ? 'This paper couldn’t be loaded. Try again in a moment.'
          : 'This paper isn’t available. The link may have been turned off.'}</p>}
      <p className={`${styles.gone} ${styles.madeWith}`}><Link href="/">Made with Scholarly</Link></p>
    </main>
  );
}
