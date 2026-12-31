// Sends the follow-up reminders: finds who turned them on, works out what is due from their saved list, and emails
// each student at most once a day, naming the researchers. Each researcher is only ever reminded about once.
import type { SupabaseClient } from '@supabase/supabase-js';
import { signUpDone } from '../../features/account/age';
import { emailPage, paragraph, smallLink } from '../email/layout';
import { emailsOf, followUpDue, listEmails, shortDate, type SentEmail } from '../../storage/outreach';
import { SITE_URL } from '../seo/site';

export const REMINDER_CAP = 50; // a day: Resend's free 100 are shared with sign-up and error emails
const FROM = 'Scholarly <reminders@mail.bescholarly.org>';
const PAGE = 100; // students read at a time, their saved lists in one go
const TIME_LIMIT_MS = 45_000; // stops before Vercel does at 60s; the rest are sent the next day
const GAP_MS = 600; // Resend refuses sends that come too fast

type Due = [researcherId: string, email: SentEmail];
// Names come from the student's own saved list: kept to one short line each
const line = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 120);
const noted = (researcherId: string) => researcherId.slice(0, 40); // as it is stored among those already sent
const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// The email itself: the shared Scholarly look, a few plain sentences, one blue button, and a way to stop. It never uses the student's name.
export function reminderEmail(due: Due[], stopToken: string) {
  const one = due.length === 1;
  const names = due.map(([, e]) => line(e.name) || 'a researcher');
  const stopPage = `${SITE_URL}/reminders/stop?token=${stopToken}`;
  // The button opens the follow-up for one researcher, or the list for several
  const open = `${SITE_URL}/dashboard?followup=${one ? encodeURIComponent(due[0][0]) : 'list'}`;
  const who = due.map(([, e], i) => `${names[i]}${e.university ? ` (${line(e.university)})` : ''} on ${shortDate(e.sentAt)}`);
  const subject = one ? `Time to follow up with ${names[0]}?` : `Time to follow up with ${due.length} researchers?`;
  const intro = one ? `You emailed ${who[0]} and haven’t marked an answer.` : 'You haven’t marked an answer to these emails:';
  const nudge = 'Professors get a lot of email, so no reply doesn’t mean no. One short, polite follow-up is normal.';
  const button = one ? 'Write my follow-up' : 'Write my follow-ups';
  const heard = `Already heard back? Mark it in “Your emails” and ${one ? `we won’t remind you about ${names[0]}` : 'your list stays right'}.`;
  const text = ['Hey!', one ? `${intro} ${nudge}` : `${intro}\n${who.map((w) => `- ${w}`).join('\n')}\n\n${nudge}`, `${button}: ${open}`, heard, `You asked for this reminder. Stop these emails: ${stopPage}`].join('\n\n');
  const message = one
    ? paragraph(escape(intro)) + paragraph(nudge)
    : paragraph(escape(intro)) + who.map((w) => paragraph(escape(w), 'margin-bottom:4px;font-weight:600')).join('') + paragraph(nudge, 'margin-top:16px');
  const html = emailPage({
    art: 'follow-up',
    title: 'Hey!',
    message,
    button: { label: button, href: open },
    note: escape(heard),
    footer: `You asked for this reminder. ${smallLink(stopPage, 'Stop these emails')}`,
  });
  return {
    subject, text, html,
    // Lets mail apps show their own unsubscribe button
    headers: { 'List-Unsubscribe': `<${SITE_URL}/api/reminders/stop?token=${stopToken}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}

type Options = { key: string; now?: Date; cap?: number; timeLimit?: number; post?: typeof fetch; pause?: (ms: number) => Promise<unknown> };
type Student = { user_id: string; stop_token: string };

export async function sendReminders(admin: SupabaseClient, { key, now = new Date(), cap = REMINDER_CAP, timeLimit = TIME_LIMIT_MS, post = fetch, pause = (ms) => new Promise((r) => setTimeout(r, ms)) }: Options) {
  const started = Date.now();
  let sent = 0;
  let failed = 0;

  // One student's email. Throws if it couldn't be worked out, so the others still get theirs.
  async function remind({ user_id: userId, stop_token: token }: Student, waiting: Due[]) {
    // Only a confirmed address on an account that passed the age and Terms steps
    const { data: found, error } = await admin.auth.admin.getUserById(userId);
    if (error) throw new Error(`Account not read: ${error.message}`);
    const user = found?.user;
    if (!user?.email || !user.email_confirmed_at || !signUpDone(user)) return;

    // Claimed before sending, so a run that happens twice can't send twice
    const claim = await admin.from('email_reminders_sent')
      .upsert(waiting.map(([id]) => ({ user_id: userId, researcher_id: noted(id) })), { onConflict: 'user_id,researcher_id', ignoreDuplicates: true })
      .select('researcher_id');
    if (claim.error) throw new Error(`Reminder not noted: ${claim.error.message}`);
    const fresh = new Set((claim.data as { researcher_id: string }[]).map((r) => r.researcher_id));
    const due = waiting.filter(([id]) => fresh.has(noted(id)));
    if (!due.length) return;

    if (sent + failed > 0) await pause(GAP_MS);
    const ok = await post('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [user.email], ...reminderEmail(due, token) }),
      signal: AbortSignal.timeout(5000),
    }).then((r) => r.ok, () => false);
    if (ok) sent += 1;
    else {
      // Given back, so it is tried again tomorrow
      const back = await admin.from('email_reminders_sent').delete().eq('user_id', userId).in('researcher_id', [...fresh]);
      if (back.error) console.error(`Reminder not given back: ${back.error.message}`);
      throw new Error('Resend did not take the email');
    }
  }

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin.from('email_reminders').select('user_id, stop_token').eq('is_on', true).order('created_at').order('user_id').range(from, from + PAGE - 1);
    if (error) throw new Error(`Reminder list not read: ${error.message}`);
    const students = data as Student[];
    if (!students.length) break;

    // Their saved lists (only the emails part) and the reminders they already had
    const ids = students.map((s) => s.user_id);
    const saves = await admin.from('student_saves').select('user_id, emails:content->emails').eq('kind', 'research').in('user_id', ids);
    if (saves.error) throw new Error(`Saved lists not read: ${saves.error.message}`);
    const had = await admin.from('email_reminders_sent').select('user_id, researcher_id').in('user_id', ids);
    if (had.error) throw new Error(`Sent reminders not read: ${had.error.message}`);
    const lists = new Map((saves.data as { user_id: string; emails: unknown }[]).map((s) => [s.user_id, s.emails]));
    const reminded = new Set((had.data as { user_id: string; researcher_id: string }[]).map((r) => `${r.user_id} ${r.researcher_id}`));

    for (const student of students) {
      // What is due and not yet reminded about, from the list saved on their account
      const waiting = listEmails(emailsOf(lists.get(student.user_id))).filter(([id, e]) => followUpDue(e, now) && !reminded.has(`${student.user_id} ${noted(id)}`));
      if (!waiting.length) continue;
      if (sent + failed >= cap) return { sent, failed, late: false };
      if (Date.now() - started >= timeLimit) return { sent, failed, late: true };
      try {
        await remind(student, waiting);
      } catch (problem) {
        console.error(`Reminder not sent: ${problem instanceof Error ? problem.message : 'unknown'}`);
        failed += 1;
      }
    }
  }
  return { sent, failed, late: false };
}
