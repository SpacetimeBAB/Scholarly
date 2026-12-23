// Search by meaning for "Anything on your mind?": OpenAlex's search.semantic, with the guards that protect its allowance.
// Every new question costs money from one daily allowance shared by the whole site, so answers are cached and requests spaced.
import { fetchOpenAlex, type OpenAlexError } from '../openalex/client';
import { mapWork, type Paper, type Work } from './mapper';
import { MAX_QUESTION, MIN_QUESTION } from './question';

export const RESULTS_PER_QUESTION = 10;
/** New (not cached) questions one person may ask per day. */
export const DAILY_SEARCHES = { account: 30, anonymous: 15 };

// Preprints are left out: unreviewed uploads rank high on popular questions. Retracted and abstract-less work is left out too.
const FILTER = 'type:article|review|book-chapter,language:en,has_abstract:true,is_retracted:false';
const SELECT = 'id,display_name,publication_year,locations,open_access,doi,primary_topic,cited_by_count,authorships,abstract_inverted_index';

// Tidies what was typed; null if it is too short, too long, or has no letters or numbers to search for.
export function cleanQuestion(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const question = value.replace(/\s+/g, ' ').trim();
  if (!/[\p{L}\p{N}]/u.test(question)) return null; // "???" would match unrelated famous papers
  return question.length >= MIN_QUESTION && question.length <= MAX_QUESTION ? question : null;
}

// Recent answers, in this server's memory only, so a question is never written to disk.
const CACHE_MS = 86_400_000;
const CACHE_MAX = 200;
const cache = new Map<string, { papers: Paper[]; until: number }>();

export function cachedAnswer(question: string, now = Date.now()): Paper[] | null {
  const hit = cache.get(question.toLowerCase());
  return hit && hit.until > now ? hit.papers : null;
}

export function keepAnswer(question: string, papers: Paper[], now = Date.now()) {
  cache.delete(question.toLowerCase());
  cache.set(question.toLowerCase(), { papers, until: now + CACHE_MS });
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!); // the oldest goes first
}

// OpenAlex takes one search by meaning per second: each request books the next free second, or is told it is too busy.
const SPACING_MS = 1_100;
const MAX_WAIT_MS = 4_000;
let nextSlot = 0;

export function bookSlot(now = Date.now()): number | null {
  const wait = Math.max(0, nextSlot - now);
  if (wait > MAX_WAIT_MS) return null;
  nextSlot = now + wait + SPACING_MS;
  return wait;
}

// What the student is told when the search can't run.
export function searchFailure(error: Pick<OpenAlexError, 'kind' | 'retryAfter' | 'outOfBudget'> | null): { error: string; status: number } {
  if (error?.outOfBudget) return { error: "Today's free paper searches are used up. They reset at midnight UTC.", status: 503 };
  if (error?.kind === 'rate_limited') {
    const wait = error.retryAfter ? `about ${error.retryAfter} seconds` : 'a minute';
    return { error: `Paper search is busy right now. Try again in ${wait}.`, status: 503 };
  }
  if (error?.kind === 'timeout') return { error: 'The search took too long. Try again.', status: 504 };
  return { error: 'Paper search is temporarily unavailable.', status: 502 };
}

// Words that say nothing about the topic, dropped before matching by words.
const FILLER = new Set(('a an the of to in on for and or not is are am be do does did can could would should will how why what when where who which '
  + 'i my me you your we us they them it its their than so if about with from as at that this these those no like want know understand '
  + 'something stuff idk there have has had get got make makes really some any more most very just').split(' '));

// The topic words of a question. Lower case and punctuation-free, so nothing is read as a search operator.
export function questionWords(question: string): string {
  const words = question.toLowerCase().match(/[\p{L}\p{N}'’-]+/gu) ?? [];
  const topic = words.filter((word) => !FILLER.has(word));
  return (topic.length ? topic : words).join(' ');
}

// Fetches papers from OpenAlex. Only the question (or its topic words) is sent.
async function fetchPapers(endpoint: 'semantic' | 'works', search: Record<string, string>): Promise<Paper[]> {
  const response = await fetchOpenAlex(endpoint, 'works', {
    ...search,
    filter: FILTER,
    per_page: String(RESULTS_PER_QUESTION),
    select: SELECT,
  }, { cache: 'no-store' });
  const data = await response.json() as { results?: Work[] };
  // Some titles arrive with formatting tags in them
  return (data.results ?? []).map((work) => {
    const paper = mapWork(work);
    return { ...paper, title: paper.title.replace(/<[^>]*>/g, '') };
  });
}

// Finds papers that match the meaning of a question.
export const searchByMeaning = (question: string) => fetchPapers('semantic', { 'search.semantic': question });

// Ordinary word matching, for when OpenAlex is turning searches by meaning away.
export const searchByWords = (question: string) => fetchPapers('works', { search: questionWords(question) });
