// The one student profile search engines may list: the founder's own. Every other student's shared paper stays hidden.
// It is off until he has seen exactly what would be public (he is under 18). Turning it on is one change: `indexed: true`.
// With it on, the page always shows his latest published paper; with sharing off, the page is hidden again.

export const PUBLIC_PROFILE = {
  handle: 'JeremiasBranger',
  indexed: false,
  // Said about him on the page's search result and link preview. Only facts he has said himself on About; no school, city or contact details.
  name: 'Jeremías Branger',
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
