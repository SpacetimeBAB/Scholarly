// Email composer logic: builds the draft from a researcher's papers and the raw message Gmail's API expects.

export type DraftInput = {
  studentName: string;
  studentContext: string; // e.g. "a high school junior in Orlando"
  researcherName: string;
  paperTitle: string | null;
  paperYear: number | null;
  interest: string;
  reason: string; // why the student is interested, in their own words
};

const EMAIL_PATTERN = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

export function isValidEmail(value: string): boolean {
  return value.length <= 254 && EMAIL_PATTERN.test(value);
}

// "Dr. Jane Q. Smith" -> "Dr. Smith"-style greeting needs a title we cannot confirm, so use the full name.
export function buildDraft(input: DraftInput): { subject: string; body: string } {
  const paperLine = input.paperTitle
    ? `I recently read your paper "${input.paperTitle}"${input.paperYear ? ` (${input.paperYear})` : ''} and found it fascinating.`
    : `I have been reading about ${input.interest} and came across your work.`;
  const reasonLine = input.reason.trim() ? `${input.reason.trim()}\n\n` : '';
  const body = [
    `Dear ${input.researcherName},`,
    '',
    `My name is ${input.studentName || '[your name]'}, and I am ${input.studentContext || 'a student'} interested in ${input.interest}. ${paperLine}`,
    '',
    `${reasonLine}I would be grateful for any advice on how a student can get started in this area, and I would be glad to share more about my background if that is useful. Thank you for your time.`,
    '',
    'Sincerely,',
    input.studentName || '[your name]',
  ].join('\n');
  return { subject: input.paperTitle ? `Question about your paper: ${input.paperTitle}`.slice(0, 120) : `A student interested in ${input.interest}`.slice(0, 120), body };
}

export function buildMailto(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function base64(text: string): string {
  return typeof Buffer !== 'undefined' ? Buffer.from(text, 'utf8').toString('base64') : btoa(String.fromCharCode(...new TextEncoder().encode(text)));
}

// RFC 2047 encoding so non-ASCII subjects (accents, etc.) survive.
function encodeHeader(value: string): string {
  return /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${base64(value)}?=`;
}

// Builds the base64url RFC 822 message for the Gmail API "send" call. Header injection is rejected, not stripped.
export function buildGmailRaw(to: string, subject: string, body: string): string {
  if (!isValidEmail(to)) throw new Error('Recipient address is invalid.');
  if (/[\r\n]/.test(subject)) throw new Error('Subject cannot contain line breaks.');
  const message = [
    `To: ${to}`,
    `Subject: ${encodeHeader(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    base64(body.replace(/\r?\n/g, '\r\n')),
  ].join('\r\n');
  return base64(message).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
