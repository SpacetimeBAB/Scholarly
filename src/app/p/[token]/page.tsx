// The page a share link opens: one student's paper, read-only, hidden from search engines.
import Link from 'next/link';
import { createSupabaseServerClient } from '../../../../lib/supabase/server-client';
import PaperView, { PrintSheet } from '../../../features/profile/PaperView';
import { cleanShared } from '../../../features/profile/shared';
import styles from '../../../features/profile/Profile.module.css';

export const metadata = { title: 'Student preprint · Scholarly', robots: { index: false, follow: false }, referrer: 'no-referrer' as const };

export default async function SharedPaperPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let paper: ReturnType<typeof cleanShared> | null = null;
  let failed = false; // a server problem, which is not the same as a link that was turned off
  if (/^[0-9a-f]{32}$/.test(token)) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('get_shared_profile', { p_token: token });
    failed = Boolean(error);
    if (!error && data) paper = cleanShared(data);
  }

  return (
    <main className={styles.page}>
      {paper && !('problem' in paper)
        ? <PrintSheet><PaperView profile={paper.profile} figures={paper.figures} /></PrintSheet>
        : <p className={styles.gone}>{failed ? 'This paper couldn’t be loaded. Try again in a moment.' : 'This paper isn’t available. The link may have been turned off.'}</p>}
      <p className={`${styles.gone} ${styles.madeWith}`}><Link href="/">Made with Scholarly</Link></p>
    </main>
  );
}
