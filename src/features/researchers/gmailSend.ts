// Sends one email from the student's own Gmail: the browser asks Google for permission to send, then calls Gmail directly.
// Switched off unless both settings are present. Nothing here goes through Scholarly's server, and the permission is never saved.
import { gmailSendClientId } from '../../lib/gmail-config';

const SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const SCRIPT = 'https://accounts.google.com/gsi/client';
const SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

/** `message` is safe to show the student. */
export class GmailError extends Error {}

export type Email = { to: string; subject: string; body: string };

// One plain address, with nothing that could add more recipients or headers.
export const isEmailAddress = (value: string) => /^[^\s@,;:<>()"]+@[^\s@,;:<>()"]+\.[^\s@,;:<>()"]+$/.test(value.trim());

const base64 = (text: string) => btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(''));

// Subjects with accents or symbols travel as short encoded pieces, never splitting a character.
function header(value: string): string {
  const clean = value.replace(/[\r\n]+/g, ' ');
  if (/^[\x20-\x7e]*$/.test(clean) && clean.length <= 70) return clean;
  const pieces: string[] = [''];
  for (const character of clean) {
    if (new TextEncoder().encode(pieces[pieces.length - 1] + character).length > 39) pieces.push('');
    pieces[pieces.length - 1] += character;
  }
  return pieces.map((piece) => `=?UTF-8?B?${base64(piece)}?=`).join('\r\n ');
}

// Builds the message in the form Gmail expects (base64url of a standard email).
export function rawMessage({ to, subject, body }: Email): string {
  if (!isEmailAddress(to)) throw new GmailError('Check the address in the To box.');
  const lines = [
    `To: ${to.trim()}`,
    `Subject: ${header(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    ...(base64(body.replace(/\r?\n/g, '\r\n')).match(/.{1,76}/g) ?? []),
  ];
  return base64(lines.join('\r\n')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

type TokenResponse = { access_token?: string; scope?: string; error?: string };
type Google = { accounts: { oauth2: { initTokenClient(options: {
  client_id: string; scope: string; callback: (response: TokenResponse) => void; error_callback: (error: { type?: string }) => void;
}): { requestAccessToken(): void } } } };
const google = () => (window as Window & { google?: Google }).google;

let loading: Promise<void> | null = null;

// Fetches Google's sign-in script, only once a student has chosen Send.
export function loadGoogle(): Promise<void> {
  if (google()?.accounts?.oauth2) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { loading = null; script.remove(); reject(new GmailError('Couldn’t reach Google. Nothing was sent. Try again, or use Open in Gmail.')); };
    document.head.append(script);
  });
  return loading;
}

const NOT_ALLOWED = 'Nothing was sent, because permission to send wasn’t given. If your school blocks it, use Open in Gmail.';

// Opens Google's window. Must be called straight from a click, after loadGoogle() has finished.
export function askPermission(): Promise<string> {
  return new Promise((resolve, reject) => {
    const client = google()!.accounts.oauth2.initTokenClient({
      client_id: gmailSendClientId()!,
      scope: SCOPE,
      callback: ({ access_token, scope, error }) => {
        if (!error && access_token && scope?.split(' ').includes(SCOPE)) resolve(access_token);
        else reject(new GmailError(NOT_ALLOWED));
      },
      error_callback: ({ type }) => reject(new GmailError(type === 'popup_failed_to_open'
        ? 'Your browser blocked Google’s window. Nothing was sent. Allow pop-ups, then try again.'
        : NOT_ALLOWED)),
    });
    client.requestAccessToken();
  });
}

const UNSURE = 'We couldn’t confirm it was sent. Check your Gmail Sent folder before trying again.';

// Sends the email. Only a clear refusal is reported as "not sent"; a lost connection might have sent it.
export async function sendEmail(token: string, email: Email): Promise<void> {
  const raw = rawMessage(email);
  let response: Response;
  try {
    response = await fetch(SEND_URL, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ raw }) });
  } catch {
    throw new GmailError(UNSURE);
  }
  if (response.ok) return;
  if (response.status >= 500) throw new GmailError(UNSURE);
  if (response.status === 429) throw new GmailError('Gmail says you’ve sent too much for now. Nothing was sent. Try again later.');
  if (response.status === 401 || response.status === 403) throw new GmailError('Gmail didn’t allow sending from this account. Nothing was sent. Use Open in Gmail instead.');
  throw new GmailError('Gmail couldn’t send this. Nothing was sent. Check the address, or use Open in Gmail.');
}
