// The list of researchers a student says they emailed: its shape, how two copies merge, and when a follow-up is due.
// It is saved with the preferences (see preferences.ts). No email address is ever part of it.

export type EmailStatus = 'waiting' | 'replied' | 'no' | 'yes';
export const STATUS_LABELS: Record<EmailStatus, string> = { waiting: 'Waiting', replied: 'Replied', no: 'Said no', yes: 'Said yes' };
export const FOLLOW_UP_DAYS = 7;
export const SENT_MAX = 100;

export type SentEmail = {
  name: string;
  university: string;
  sentAt: string;
  status: EmailStatus;
  /** What they sent, so the follow-up editor can show it. */
  subject: string;
  text: string;
  /** The follow-up being written, and when they said they sent it. Only one is offered. */
  followUp?: string;
  followedUpAt?: string;
  /** Taken off the list. Kept as an empty entry so other devices take it off too. */
  removed?: boolean;
  /** When this entry last changed: the newer copy wins. */
  at: string;
};
export type SentEmails = Record<string, SentEmail>;

const str = (value: unknown) => (typeof value === 'string' ? value : '');

// Rebuilds a saved list, sorted by id so two copies compare equal. The newest entries are kept when it is full.
export function emailsOf(value: unknown): SentEmails {
  if (typeof value !== 'object' || value === null) return {};
  return Object.fromEntries(Object.entries(value as Record<string, Partial<SentEmail> | null>)
    .filter(([, e]) => typeof e?.sentAt === 'string' && typeof e.at === 'string' && Object.hasOwn(STATUS_LABELS, str(e.status)))
    .sort(([, a], [, b]) => (str(a!.at) < str(b!.at) ? 1 : -1))
    .slice(0, SENT_MAX)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([id, e]) => [id, {
      name: str(e!.name), university: str(e!.university), sentAt: e!.sentAt!, status: e!.status!, subject: str(e!.subject), text: str(e!.text),
      ...(str(e!.followUp) && { followUp: e!.followUp }), ...(str(e!.followedUpAt) && { followedUpAt: e!.followedUpAt }), ...(e!.removed === true && { removed: true }), at: e!.at!,
    }]));
}

/** One entry per researcher: the one changed last wins. */
export function mergeEmails(device: SentEmails, account: SentEmails): SentEmails {
  const merged = { ...account };
  for (const [id, entry] of Object.entries(device)) if (!merged[id] || entry.at >= merged[id].at) merged[id] = entry;
  return emailsOf(merged);
}

/** The entries to show, the most recently sent first. */
export const listEmails = (emails: SentEmails) =>
  Object.entries(emails).filter(([, e]) => !e.removed).sort(([, a], [, b]) => (a.sentAt < b.sentAt ? 1 : -1));

// Whole calendar days on this device's clock
export function daysSince(iso: string, now: Date) {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((day(now) - day(new Date(iso))) / 86_400_000));
}
export const followUpDue = (e: SentEmail, now: Date) => !e.removed && e.status === 'waiting' && !e.followedUpAt && daysSince(e.sentAt, now) >= FOLLOW_UP_DAYS;
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function newEmail(sent: { name: string; university: string; subject: string; text: string }, now = new Date()): SentEmail {
  const at = now.toISOString();
  return { ...sent, sentAt: at, status: 'waiting', at };
}

/** Changes one entry and stamps the time, so this copy wins over older ones. */
export function editEmail(emails: SentEmails, id: string, change: Partial<SentEmail>, now = new Date()): SentEmails {
  return emails[id] ? { ...emails, [id]: { ...emails[id], ...change, at: now.toISOString() } } : emails;
}

/** Takes one off the list and drops the name and what was written (Undo still holds them on screen). */
export const removeEmail = (emails: SentEmails, id: string, now = new Date()) =>
  editEmail(emails, id, { removed: true, name: '', university: '', subject: '', text: '', followUp: '' }, now);
