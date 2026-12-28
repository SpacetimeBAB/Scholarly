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

// The invented example shown beside the email: the student, school and paper are not real
export const EXAMPLE = {
  subject: 'High school student: a question about your pollinator counts',
  greeting: 'Good afternoon Dr. Okafor,',
  body: [
    'My name is Sam Rivera, and I am a junior at Lakeview High School. I have spent two summers logging insects in our school garden and I can work with spreadsheets and a little Python.',
    'I read your 2025 paper on night pollinators in city parks. I did not expect streetlights to change which moths visited.',
    'I wondered whether warmer-colored bulbs would change that. Our garden has both kinds nearby, so I could help collect counts for a small comparison.',
    'Would you have 20 minutes to talk? I am free weekdays after 3:30. If this is not a fit, I would be grateful for another name.',
  ],
  signOff: 'Thank you for your time,',
  name: 'Sam Rivera',
};

// Spots a draft that copies the example: this many words in a row, ignoring capitals and punctuation.
// Long enough that greetings, thanks and ordinary phrases don't count; the greeting and sign-off are never compared,
// and a run has to sit inside one sentence of the example, so two ordinary sentences in the same order don't count.
const COPY_RUN = 8;
const words = (text: string) => text.toLowerCase().replace(/[’']/g, '').match(/[\p{L}\p{N}]+/gu) ?? [];
const runs = (list: string[]) => list.slice(COPY_RUN - 1).map((_, i) => list.slice(i, i + COPY_RUN).join(' '));
const EXAMPLE_RUNS = new Set(EXAMPLE.body.flatMap((paragraph) => paragraph.split(/[.?!](?:\s|$)/).flatMap((sentence) => runs(words(sentence)))));
export const copiesExample = (text: string) => runs(words(text)).some((run) => EXAMPLE_RUNS.has(run));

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
