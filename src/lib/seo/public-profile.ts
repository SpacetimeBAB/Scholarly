// The one student profile search engines may list: the founder's own. Every other student's shared paper stays hidden.
// Switched on Dec 30 after he saw exactly what would be public (he is under 18). Turning it off again is one change: `indexed: false`.
// With it on, the page always shows his latest published paper; with sharing off, the page is hidden again.

export const PUBLIC_PROFILE = {
  handle: 'JeremiasBranger',
  indexed: true,
  // Said about him on the page's search result and link preview. Only facts he has said himself on About; no contact details (his paper may name his school and city by his choice).
  name: 'Jeremías Branger',
  alternateName: 'Jeremias Branger', // the same name without the accent, as many people type it
  title: 'Jeremías Branger’s Scholarly Profile',
  description: 'Jeremías Branger is an aspiring physics researcher and the founder of Scholarly. Read his student profile paper.',
};

export const FOUNDER_HANDLE = PUBLIC_PROFILE.handle;

/** Whether this @name is the founder's and the exception is switched on. Capitals don't matter, as with every @name. */
export const isPublicProfile = (handle: string) => PUBLIC_PROFILE.indexed && handle.toLowerCase() === PUBLIC_PROFILE.handle.toLowerCase();

/** The same check for a request path such as "/@JeremiasBranger" (the @ may arrive as %40). */
export function isPublicProfilePath(path: string) {
  try { return isPublicProfile(decodeURIComponent(path).replace(/^\/@/, '')); } catch { return false; } // a badly encoded address is just not his
}
