// Pure helpers for the email composer: the starter outline, the suggested subject, blanks and the profile lines.
import type { Publication } from './helpers';

// The guide's steps. Paragraph N of the starter outline belongs to step N; the sign-off shares the last step.
export const GUIDE = [
  { title: 'Greet them by title and last name', tip: '“Dr.” or “Professor”, then the last name. Never a first name.' },
  { title: 'Say who you are', tip: 'Name, grade, school, and the one or two things you can already do. Keep it short.' },
  { title: 'Show you read their work', tip: 'Name one paper and one thing in it. This is what tells them the email is only for them.' },
  { title: 'Ask your question or share your idea', tip: 'One clear question or idea is stronger than three.' },
  { title: 'Connect it to their work', tip: 'Why them? Say what you could help with or bring.' },
  { title: 'Make a small ask', tip: 'A short call, when you are free, and an easy way to say no. Leave out your phone and home address.' },
];

const SUFFIX = /^(jr|sr|ii|iii|iv|phd|md)\.?$/i;
export function lastName(name: string): string {
  const parts = name.trim().split(/[\s,]+/).filter((p) => !SUFFIX.test(p));
  return parts.at(-1) ?? name.trim();
}

export function outline(name: string, papers: Publication[]): string {
  const paper = papers[0];
  const title = paper ? `“${paper.title.trim()}”${paper.year ? ` (${paper.year})` : ''}` : '[paper title]';
  return [
    `Good morning Dr. ${lastName(name)},`,
    'My name is [your name], and I am a [grade] at [your high school]. I have worked on [one or two skills or projects].',
    `I read your paper ${title}. The part that stayed with me was [one specific finding].`,
    'It made me wonder [your question or idea].',
    'I think this connects to your work because [the link], and I would like to help with [something you could do].',
    'Would you have 20 minutes to talk? I am free [days and times]. If this is not a fit, is there someone you would suggest?',
    'Thank you for your time,\n[your name]',
  ].join('\n\n');
}

export const suggestSubject = (topic: string | undefined) =>
  `High school student: a question about your ${topic ? `work on ${topic}` : 'research'}`.slice(0, 200);

// Blanks still to fill, like "[your name]". Numbered citations such as [1] are not blanks.
const BLANK = /\[[a-z][^\]\n]{1,60}\]/g;
export const blanksIn = (text: string) => [...text.matchAll(BLANK)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
export const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

// Which paragraph (blank lines separate them) holds this position.
export const paragraphAt = (text: string, position: number) => text.slice(0, position).split(/\n\s*\n/).length - 1;

// ---- the profile paper ----
export const linkLine = (url: string) => `I’ve put together a Scholarly profile, where you can see what I’ve worked on so far: ${url}`;
export const PDF_LINE = 'I’ve attached my Scholarly profile as a PDF, so you can see what I’ve worked on so far.';
export const promisesPdf = (text: string) => /attached my [^.\n]*PDF/i.test(text);

// Puts a sentence in its own paragraph above the sign-off (at the end if there is none).
export function addAboveSignOff(text: string, line: string): string {
  if (text.includes(line)) return text;
  const signOff = /\n\n(?=(thank you|thanks|sincerely|best|cordially|kind regards|regards|respectfully)\b[^\n]*(\n|$))/gi;
  const at = [...text.matchAll(signOff)].at(-1)?.index;
  if (at === undefined) return text.trim() ? `${text.trimEnd()}\n\n${line}` : line;
  return `${text.slice(0, at)}\n\n${line}${text.slice(at)}`;
}

// Swaps the quoted paper title in the draft for another, or adds a sentence about it.
export function withPaper(text: string, paper: Publication, known: Publication[]): string {
  const title = `“${paper.title.trim()}”${paper.year ? ` (${paper.year})` : ''}`;
  if (text.includes(title)) return text;
  for (const other of known) {
    const old = `“${other.title.trim()}”${other.year ? ` (${other.year})` : ''}`;
    if (text.includes(old)) return text.replace(old, () => title);
  }
  if (text.includes('[paper title]')) return text.replace('[paper title]', () => title);
  return addAboveSignOff(text, `I read your paper ${title} and I would like to ask about it.`);
}
