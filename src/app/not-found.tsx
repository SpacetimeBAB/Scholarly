// "Page not found": shown for any address that doesn't exist.
import Link from 'next/link';
import ErrorPaper from '../ui/errors/ErrorPaper';
import styles from '../ui/errors/ErrorPaper.module.css';

export const metadata = { title: 'Page not found', robots: { index: false, follow: false } };

export default function NotFound() {
  return (
    <ErrorPaper
      kicker="Notice of retraction"
      code="Error 404"
      title="This page was never published, or it moved."
      actions={<><Link className={styles.primary} href="/">Back to Home</Link><Link className={styles.ghost} href="/research">Explore research</Link></>}
    >
      <p>We can’t find the page you asked for. The link may have a typo, or the page may have been taken down.</p>
    </ErrorPaper>
  );
}
