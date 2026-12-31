// Sends the follow-up reminders: finds who turned them on, works out what is due from their saved list, and emails
// each student at most once a day, naming the researchers. Each researcher is only ever reminded about once.
import type { SupabaseClient } from '@supabase/supabase-js';
import { signUpDone } from '../../features/account/age';
import { emailPage, paragraph, smallLink } from '../email/layout';
import { emailsOf, followUpDue, listEmails, shortDate, type SentEmail } from '../../storage/outreach';
import { SITE_URL } from '../seo/site';

export const REMINDER_CAP = 50; // a day: Resend's free 100 are shared with sign-up and error emails
const FROM = 'Scholarly <reminders@mail.bescholarly.org>';
const PAGE = 500;
const GAP_MS = 600; // Resend refuses sends that come too fast

type Due = [researcherId: string, email: SentEmail];
// Names come from the student's own saved list: kept to one short line each
const line = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 120);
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

type Options = { key: string; now?: Date; cap?: number; post?: typeof fetch; pause?: (ms: number) => Promise<unknown> };

export async function sendReminders(admin: SupabaseClient, { key, now = new Date(), cap = REMINDER_CAP, post = fetch, pause = (ms) => new Promise((r) => setTimeout(r, ms)) }: Options) {
  let sent = 0;
  let failed = 0;
  for (let from = 0; sent + failed < cap; from += PAGE) {
    const { data: students, error } = await admin.from('email_reminders').select('user_id, stop_token').order('created_at').order('user_id').range(from, from + PAGE - 1);
    if (error) throw new Error(`Reminder list not read: ${error.message}`);
    if (!students.length) break;

    for (const { user_id: userId, stop_token: token } of students as { user_id: string; stop_token: string }[]) {
      if (sent + failed >= cap) break;
      // What is due, from the list saved on their account
      const save = await admin.from('student_saves').select('content').eq('user_id', userId).eq('kind', 'research').maybeSingle();
      if (save.error) throw new Error(`Saved list not read: ${save.error.message}`);
      const waiting = listEmails(emailsOf((save.data?.content as { emails?: unknown } | undefined)?.emails)).filter(([, e]) => followUpDue(e, now));
      if (!waiting.length) continue;

      // Only a confirmed address on an account that passed the age and Terms steps
      const { data: found } = await admin.auth.admin.getUserById(userId);
      const user = found?.user;
      if (!user?.email || !user.email_confirmed_at || !signUpDone(user)) continue;

      // Claimed before sending, so a run that happens twice can't send twice
      const claim = await admin.from('email_reminders_sent')
        .upsert(waiting.map(([id]) => ({ user_id: userId, researcher_id: id.slice(0, 40) })), { onConflict: 'user_id,researcher_id', ignoreDuplicates: true })
        .select('researcher_id');
      if (claim.error) throw new Error(`Reminder not noted: ${claim.error.message}`);
      const fresh = new Set((claim.data as { researcher_id: string }[]).map((r) => r.researcher_id));
      const due = waiting.filter(([id]) => fresh.has(id.slice(0, 40)));
      if (!due.length) continue;

      if (sent + failed > 0) await pause(GAP_MS);
      const ok = await post('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: FROM, to: [user.email], ...reminderEmail(due, token) }),
        signal: AbortSignal.timeout(5000),
      }).then((r) => r.ok, () => false);
      if (ok) sent += 1;
      else {
        failed += 1;
        // Given back, so it is tried again tomorrow
        await admin.from('email_reminders_sent').delete().eq('user_id', userId).in('researcher_id', [...fresh]);
      }
    }
  }
  return { sent, failed };
}
