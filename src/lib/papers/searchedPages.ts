// The result pages of the Papers search bar this server has already fetched today. Showing one again costs
// nothing (OpenAlex answers are cached for a day), so it doesn't count toward anyone's daily searches.
const CACHE_MS = 86_400_000;
const MOST = 500;
const pages = new Map<string, number>(); // "page|search" -> until when

export function alreadySearched(query: string, page: number, now = Date.now()): boolean {
  return (pages.get(`${page}|${query}`) ?? 0) > now;
}

export function rememberSearch(query: string, page: number, now = Date.now()) {
  pages.delete(`${page}|${query}`);
  pages.set(`${page}|${query}`, now + CACHE_MS);
  if (pages.size > MOST) pages.delete(pages.keys().next().value!); // the oldest goes first
}
