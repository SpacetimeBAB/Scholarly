'use client';

/* eslint-disable @next/next/no-html-link-for-pages -- this page runs without the app's router, so a plain link is the right choice */
// The last-resort error page: replaces the whole site when even the main layout fails, so it uses plain links and its own page shell.
import ErrorPaper from '../ui/errors/ErrorPaper';
import styles from '../ui/errors/ErrorPaper.module.css';
import '../styles/globals.css';

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <ErrorPaper
          kicker="Reviewer comments"
          code="Error 500"
          title="Revisions requested: something went wrong on our side."
          actions={<><button type="button" className={styles.primary} onClick={reset}>Try again</button><a className={styles.ghost} href="/">Back to Home</a></>}
        >
          <p>Scholarly ran into a problem. Please try again. If it keeps happening, tell us at <a href="mailto:help@bescholarly.org">help@bescholarly.org</a>.</p>
        </ErrorPaper>
      </body>
    </html>
  );
}
