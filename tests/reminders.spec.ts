// Follow-up reminder emails: who gets one, what it says, and that each researcher is only reminded about once.
import { readFileSync, writeFileSync } from 'node:fs';
import type { SupabaseClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import { GET } from '../src/app/api/cron/reminders/route';
import { accountEmails } from '../src/lib/email/account';
import { reminderEmail, sendReminders } from '../src/lib/reminders/send';

const now = new Date('2026-12-31T20:00:00Z');
const entry = (name: string, sentAt: string, status = 'waiting') => ({ name, university: 'MIT', sentAt, at: sentAt, status, subject: 'A question', text: 'Hello.' });
const emails = { A1: entry('Dr. Ada Ray', '2026-12-12T12:00:00Z'), A2: entry('Dr. Luis Ortega', '2026-12-29T12:00:00Z'), A3: entry('Dr. Mei Tanaka', '2026-12-01T12:00:00Z', 'yes') };
const member = { email: 'student@example.com', email_confirmed_at: '2026-01-01', user_metadata: { age_ok: true, terms_ok: '2026-12-28T00:00:00.000Z' }, app_metadata: {} };

// A stand-in for the three tables; `noted` is the list of reminders already sent
function fakeAdmin(user: object = member, students = ['u1'], noted = new Set<string>()) {
  return {
    auth: { admin: { getUserById: async () => ({ data: { user }, error: null }) } },
    from: (table: string) => {
      if (table === 'email_reminders') {
        const query = { select: () => query, eq: () => query, order: () => query, range: async (from: number) => ({ data: from ? [] : students.map((id) => ({ user_id: id, stop_token: 'tok' })), error: null }) };
        return query;
      }
      if (table === 'student_saves') {
        const query = { select: () => query, eq: () => query, in: async () => ({ data: students.map((id) => ({ user_id: id, emails })), error: null }) };
        return query;
      }
      return {
        select: () => ({ in: async () => ({ data: [...noted].map((key) => ({ user_id: key.split(' ')[0], researcher_id: key.split(' ')[1] })), error: null }) }),
        upsert: (rows: { user_id: string; researcher_id: string }[]) => ({ select: async () => {
          if (rows[0].user_id === 'broken') return { data: null, error: { message: 'no' } };
          const fresh = rows.filter((r) => !noted.has(`${r.user_id} ${r.researcher_id}`));
          fresh.forEach((r) => noted.add(`${r.user_id} ${r.researcher_id}`));
          return { data: fresh, error: null };
        } }),
        delete: () => ({ eq: (_: string, user: string) => ({ in: async (__: string, ids: string[]) => { ids.forEach((id) => noted.delete(`${user} ${id}`)); return { error: null }; } }) }),
      };
    },
  } as unknown as SupabaseClient;
}

function outbox(status = 200) {
  const sent: Array<{ to: string[]; subject: string; text: string; headers: Record<string, string> }> = [];
  const post = (async (_: string, init: RequestInit) => { sent.push(JSON.parse(init.body as string)); return new Response('{}', { status }); }) as unknown as typeof fetch;
  return { sent, post };
}
const run = (admin: SupabaseClient, post: typeof fetch) => sendReminders(admin, { key: 'k', now, post, pause: async () => {} });

test('one email names only the follow-ups that are due, with a way to stop, and is not sent again', async () => {
  const admin = fakeAdmin();
  const { sent, post } = outbox();
  expect(await run(admin, post)).toEqual({ sent: 1, failed: 0, late: false });
  expect(sent[0].to).toEqual(['student@example.com']);
  expect(sent[0].subject).toBe('Time to follow up with Dr. Ada Ray?');
  expect(sent[0].text).toContain('Dr. Ada Ray (MIT) on Dec 12');
  expect(sent[0].text).not.toContain('Ortega');
  expect(sent[0].text).not.toContain('Tanaka');
  expect(sent[0].text).not.toContain('Hello.');
  expect(sent[0].text).toContain('https://bescholarly.org/reminders/stop?token=tok');
  expect(sent[0].text).toContain('https://bescholarly.org/dashboard?followup=A1');
  expect(sent[0].headers['List-Unsubscribe']).toContain('/api/reminders/stop?token=tok');
  expect(await run(admin, post)).toEqual({ sent: 0, failed: 0, late: false });
  expect(sent).toHaveLength(1);
});

test('a name cannot put markup into the email', () => {
  const { html } = reminderEmail([['A1', { ...emails.A1, name: '<a href="x">Ray</a>' }]] as Parameters<typeof reminderEmail>[0], 'tok');
  expect(html).not.toContain('<a href="x">');
});

test('a send that fails is tried again the next day', async () => {
  const admin = fakeAdmin();
  expect(await run(admin, outbox(500).post)).toEqual({ sent: 0, failed: 1, late: false });
  expect(await run(admin, outbox().post)).toEqual({ sent: 1, failed: 0, late: false });
});

test('one student’s problem doesn’t stop the others', async () => {
  const { sent, post } = outbox();
  expect(await run(fakeAdmin(member, ['broken', 'u1']), post)).toEqual({ sent: 1, failed: 1, late: false });
  expect(sent).toHaveLength(1);
});

test('a run that is out of time stops and says so', async () => {
  const { sent, post } = outbox();
  expect(await sendReminders(fakeAdmin(), { key: 'k', now, post, timeLimit: 0 })).toEqual({ sent: 0, failed: 0, late: true });
  expect(sent).toHaveLength(0);
});

test('an unconfirmed address or an unfinished sign-up gets nothing', async () => {
  for (const user of [{ ...member, email_confirmed_at: undefined }, { ...member, user_metadata: {} }]) {
    const { sent, post } = outbox();
    await run(fakeAdmin(user), post);
    expect(sent).toHaveLength(0);
  }
});

test('the daily job refuses a call without the secret', async () => {
  expect((await GET(new Request('http://localhost/api/cron/reminders'))).status).toBe(401);
});

// Supabase is given these files by hand, so they must match the shared layout (UPDATE_EMAILS=1 rewrites them)
test('the sign-up and reset templates match the shared email look', () => {
  for (const [name, { html }] of Object.entries(accountEmails)) {
    const file = `supabase/templates/${name}.html`;
    if (process.env.UPDATE_EMAILS) writeFileSync(file, html);
    expect(readFileSync(file, 'utf8')).toBe(html);
    expect(html).toContain('href="{{ .ConfirmationURL }}"');
  }
});
