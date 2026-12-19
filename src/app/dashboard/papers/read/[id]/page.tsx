'use client';

// In-site paper reader: abstract + the open-access PDF shown inside Scholarly (no leaving the site).
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Paper } from '../../../../../lib/papers/mapper';
import { recordProgress } from '../../../../../lib/local/store';
import styles from '../../../dashboard.module.css';

type Detail = { paper: Paper; readable: boolean };

export default function PaperReaderPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [pdfFailed, setPdfFailed] = useState(false);
  const [pdfUrl, setPdfUrl] = useState('');

  // Loads the paper details; a failed request is shown as a real error (no placeholder content).
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/papers/${encodeURIComponent(id)}`)
      .then(async (response) => {
        const data = await response.json() as Detail & { error?: string };
        if (!response.ok) throw new Error(data.error ?? 'Unable to load this paper.');
        if (!cancelled) { setDetail(data); recordProgress('paper_read'); }
      })
      .catch((caught: Error) => { if (!cancelled) setError(caught.message); });
    return () => { cancelled = true; };
  }, [id]);

  // Downloads the PDF once through our proxy and shows it from a blob URL; a failed download is reported, never a blank frame.
  useEffect(() => {
    if (!detail?.readable) return;
    let cancelled = false;
    let objectUrl = '';
    fetch(`/api/papers/${encodeURIComponent(id)}/pdf`).then(async (response) => {
      if (!response.ok) throw new Error('pdf');
      const blob = await response.blob();
      if (cancelled) return;
      objectUrl = URL.createObjectURL(blob);
      setPdfUrl(objectUrl);
    }).catch(() => { if (!cancelled) setPdfFailed(true); });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [detail, id]);

  const paper = detail?.paper;
  const externalLink = paper ? paper.links.publisher ?? paper.links.arxiv ?? paper.links.pdf : undefined;
  return (
    <main className={styles.home} data-testid="paper-reader">
      <header className={styles.homeHeader}>
        <div>
          <p className={styles.kicker}>Reading</p>
          <h1>{paper?.title ?? (error ? 'Paper unavailable' : 'Loading paper...')}</h1>
          {paper && <p className={styles.dashboardSub}>{paper.authors}{paper.year ? ` · ${paper.year}` : ''}{paper.topic ? ` · ${paper.topic}` : ''}</p>}
        </div>
        <Link className={styles.secondaryButton} href="/dashboard/papers">Back to papers</Link>
      </header>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {paper && (
        <>
          {paper.abstract && <section className={styles.homeCard}><p className={styles.cardEyebrow}>Abstract</p><p>{paper.abstract}</p></section>}
          {detail.readable && !pdfFailed && !pdfUrl ? <p className={styles.muted} role="status">Loading the full text...</p> : detail.readable && !pdfFailed ? (
            <iframe title={`Full text of ${paper.title}`} src={pdfUrl} style={{ width: '100%', height: '80vh', border: '1px solid var(--line)', borderRadius: 12, background: '#fff', marginTop: 16 }} />
          ) : (
            <section className={styles.homeCard} role="status">
              <p>{pdfFailed ? 'The free PDF could not be loaded right now.' : 'The full text of this paper is not openly available, so only the abstract can be shown here.'}</p>
              {externalLink && <a className={styles.textLink} href={externalLink} target="_blank" rel="noopener noreferrer">Open the publisher page</a>}
            </section>
          )}
        </>
      )}
    </main>
  );
}
