'use client';

// "Something went wrong": shown when a page crashes. Trying again re-runs it without losing the rest of the site.
import Link from 'next/link';
import ErrorPaper from '../ui/errors/ErrorPaper';
import styles from '../ui/errors/ErrorPaper.module.css';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorPaper
      kicker="Reviewer comments"
      code="Error 500"
      title="Revisions requested: something went wrong on our side."
      actions={<><button type="button" className={styles.primary} onClick={reset}>Try again</button><Link className={styles.ghost} href="/">Back to Home</Link></>}
    >
      <p>Scholarly ran into a problem loading this page. Please try again. If it keeps happening, tell us at <a href="mailto:help@bescholarly.org">help@bescholarly.org</a>.</p>
    </ErrorPaper>
  );
}
