'use client';

// Email composer: draft an introduction to a researcher from their papers, then copy it, open it in your mail app, or send it from your own Gmail.
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { getSupabaseClient } from '../../../../lib/supabase/client';
import { buildDraft, buildGmailRaw, buildMailto, isValidEmail } from '../../../lib/email/compose';
import { recordProgress } from '../../../lib/local/store';
import { useDashboardProfile, useResearcherDetail } from '../dashboard-data';
import styles from '../dashboard.module.css';

const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.send';

export default function EmailPage() {
  return <Suspense fallback={<main className={styles.home}><p className={styles.muted}>Loading composer...</p></main>}><Composer /></Suspense>;
}

function Composer() {
  const params = useSearchParams();
  const researcherId = params.get('researcher');
  const name = (params.get('name') ?? 'the researcher').slice(0, 120);
  const detail = useResearcherDetail(researcherId);
  const profile = useDashboardProfile().data;
  const papers = useMemo(() => detail.data?.recentPublications ?? [], [detail.data]);
  const interest = profile?.interestLabel && profile.interestLabel !== 'Choose an interest' ? profile.interestLabel : 'research';

  const [studentName, setStudentName] = useState('');
  const [context, setContext] = useState('');
  const [reason, setReason] = useState('');
  const [paperId, setPaperId] = useState<string | null>(null);
  const [to, setTo] = useState('');
  const [subjectEdit, setSubjectEdit] = useState<string | null>(null);
  const [bodyEdit, setBodyEdit] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [gmailToken, setGmailToken] = useState<string | null>(null);

  // Remembers whether Gmail access is already granted in this session (token only exists right after Google sign-in).
  useEffect(() => {
    void getSupabaseClient().auth.getSession().then(({ data }) => setGmailToken(data.session?.provider_token ?? null));
  }, []);

  const paper = papers.find((item) => item.id === paperId) ?? null;
  // The suggested draft follows the inputs until the student edits the text; after that their edits win.
  const suggested = useMemo(() => buildDraft({ studentName, studentContext: context, researcherName: name, paperTitle: paper?.title ?? null, paperYear: paper?.year ?? null, interest, reason }), [studentName, context, name, paper, interest, reason]);
  const subject = subjectEdit ?? suggested.subject;
  const body = bodyEdit ?? suggested.body;
  const edited = subjectEdit !== null || bodyEdit !== null;

  async function copy() {
    setError('');
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setStatus('Draft copied to your clipboard.');
      recordProgress('email');
    } catch {
      setError('Could not copy. Select the text and copy it manually.');
    }
  }

  function openMailApp() {
    if (!isValidEmail(to)) { setError('Enter the researcher\'s email address first.'); return; }
    setError('');
    window.location.href = buildMailto(to, subject, body);
    recordProgress('email');
  }

  async function connectGmail() {
    setError('');
    const { error: oauthError } = await getSupabaseClient().auth.signInWithOAuth({
      provider: 'google',
      options: { scopes: GMAIL_SCOPE, redirectTo: window.location.href },
    });
    if (oauthError) setError(`Could not start Google sign-in: ${oauthError.message}`);
  }

  async function sendWithGmail() {
    setError(''); setStatus('');
    if (!isValidEmail(to)) { setError('Enter the researcher\'s email address first.'); return; }
    if (!gmailToken) { setError('Connect Gmail first.'); return; }
    try {
      const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: { Authorization: `Bearer ${gmailToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw: buildGmailRaw(to, subject, body) }),
      });
      if (!response.ok) {
        // Show the real reason (expired token, missing permission) instead of pretending it sent.
        if (response.status === 401) setGmailToken(null);
        throw new Error(response.status === 401 ? 'Your Gmail connection expired. Connect Gmail again.' : `Gmail refused the message (status ${response.status}).`);
      }
      setStatus(`Sent to ${to} from your Gmail.`);
      recordProgress('email');
    } catch (caught) {
      setError((caught as Error).message);
    }
  }

  return (
    <main className={styles.home} data-testid="email-composer">
      <header className={styles.homeHeader}>
        <div><p className={styles.kicker}>Reach out</p><h1>Email {name}</h1><p className={styles.dashboardSub}>Scholarly drafts it from their papers. You review, edit and send. Nothing is sent without your click.</p></div>
        <Link className={styles.secondaryButton} href={researcherId ? `/dashboard/researchers?researcher=${encodeURIComponent(researcherId)}` : '/dashboard/researchers'}>Back to researchers</Link>
      </header>
      {detail.error && <p className={styles.error} role="alert">Could not load their papers: {(detail.error as Error).message}</p>}
      <section className={styles.homeCard}>
        <p className={styles.cardEyebrow}>1. About you</p>
        <label htmlFor="student-name">Your name</label>
        <input id="student-name" className={styles.paperSearchInput} value={studentName} onChange={(event) => setStudentName(event.target.value)} maxLength={80} />
        <label htmlFor="student-context">Who you are (for example, a high school junior in Orlando)</label>
        <input id="student-context" className={styles.paperSearchInput} value={context} onChange={(event) => setContext(event.target.value)} maxLength={120} />
        <label htmlFor="student-reason">Why you are interested (a sentence or two, in your words)</label>
        <textarea id="student-reason" className={styles.paperSearchInput} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={600} />
      </section>
      <section className={styles.homeCard}>
        <p className={styles.cardEyebrow}>2. Pick a paper to mention</p>
        {detail.isLoading && researcherId && <p className={styles.muted}>Loading their papers...</p>}
        {!papers.length && !detail.isLoading && <p className={styles.muted}>No papers found, so the draft will mention your interest instead.</p>}
        <div role="radiogroup" aria-label="Paper to mention">
          {papers.map((item) => <label key={item.id} style={{ display: 'block', margin: '6px 0' }}><input type="radio" name="paper" checked={paperId === item.id} onChange={() => { setPaperId(item.id); setSubjectEdit(null); setBodyEdit(null); }} /> {item.title}{item.year ? ` (${item.year})` : ''}</label>)}
        </div>
      </section>
      <section className={styles.homeCard}>
        <p className={styles.cardEyebrow}>3. Review and send</p>
        <label htmlFor="to">Their email address (find it on their university page; Scholarly does not store or look up addresses)</label>
        <input id="to" type="email" className={styles.paperSearchInput} value={to} onChange={(event) => setTo(event.target.value)} maxLength={254} />
        <label htmlFor="subject">Subject</label>
        <input id="subject" className={styles.paperSearchInput} value={subject} onChange={(event) => setSubjectEdit(event.target.value.replace(/[\r\n]/g, ' '))} maxLength={120} />
        <label htmlFor="body">Message</label>
        <textarea id="body" className={styles.paperSearchInput} rows={12} value={body} onChange={(event) => setBodyEdit(event.target.value)} maxLength={4000} />
        {edited && <button className={styles.textButton} type="button" onClick={() => { setSubjectEdit(null); setBodyEdit(null); }}>Rebuild the suggested draft</button>}
        <div className={styles.locationActions}>
          <button className={styles.secondaryButton} type="button" onClick={() => void copy()}>Copy draft</button>
          <button className={styles.secondaryButton} type="button" onClick={openMailApp}>Open in my mail app</button>
          {gmailToken
            ? <button className={styles.searchBtn} type="button" onClick={() => void sendWithGmail()}>Send with my Gmail</button>
            : <button className={styles.searchBtn} type="button" onClick={() => void connectGmail()}>Connect Gmail to send</button>}
        </div>
        <p className={styles.muted}>Connecting Gmail only lets Scholarly send the messages you click Send on. We never read your inbox.</p>
        {status && <p role="status" style={{ color: 'var(--teal-ink)' }}>{status}</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}
      </section>
    </main>
  );
}
