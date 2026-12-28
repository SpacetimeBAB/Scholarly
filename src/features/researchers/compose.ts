// Pure helpers for the email composer: the guide, the suggested subject, paper titles and the profile lines.
import type { Publication } from './helpers';

// The guide's steps. The student writes the email themselves: nothing here goes into it.
export const GUIDE = [
  { title: 'Greet them by title and last name', tip: '“Dr.” or “Professor”, then the last name. Never a first name.' },
  { title: 'Say who you are', tip: 'Name, grade, school, and the one or two things you can already do. Keep it short.' },
  { title: 'Show you read their work', tip: 'Name one paper and one thing in it. This is what tells them the email is only for them.' },
  { title: 'Ask your question or share your idea', tip: 'One clear question or idea is stronger than three.' },
  { title: 'Connect it to their work', tip: 'Why them? Say what you could help with or bring.' },
  { title: 'Make a small ask', tip: 'A short call, when you are free, and an easy way to say no. Leave out your phone and home address.' },
];

export const suggestSubject = (topic: string | undefined) =>
  `High school student: a question about your ${topic ? `work on ${topic}` : 'research'}`.slice(0, 200);

// Unfilled blanks like "[your name]", which drafts saved from the earlier outline can still hold. Numbered citations such as [1] are not blanks.
const BLANK = /\[[a-z][^\]\n]{1,60}\]/g;
export const blanksIn = (text: string) => [...text.matchAll(BLANK)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
export const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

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

// Puts a paper's title, and nothing else, where the cursor is (replacing any selection).
export function insertTitle(text: string, paper: Publication, start: number, end = start): string {
  const title = `“${paper.title.trim()}”${paper.year ? ` (${paper.year})` : ''}`;
  const before = text.slice(0, start);
  const after = text.slice(end);
  return `${before}${before && !/[\s(]$/.test(before) ? ' ' : ''}${title}${/^[\p{L}\p{N}“(\[]/u.test(after) ? ' ' : ''}${after}`;
}
