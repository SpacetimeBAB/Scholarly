// Reads the arXiv ID out of a swapped link (arxiv.org/abs/… or /pdf/… opened on Scholarly).

export type ArxivId = {
  /** The ID without a version: 2501.12345, or hep-th/9901001 for papers from before April 2007. */
  id: string;
  /** The same with the version the link asked for (2501.12345v2), for linking back to arXiv. */
  versioned: string;
};

// New style: year, month, a dot, then 4 or 5 digits. Old style: archive, an optional subject class (math.GT), 7 digits.
const NEW_ID = /^(\d{2}(?:0[1-9]|1[0-2])\.\d{4,5})(v[1-9]\d{0,2})?$/;
const OLD_ID = /^([a-z]+(?:-[a-z]+)?)(?:\.[A-Za-z-]+)?\/(\d{7})(v[1-9]\d{0,2})?$/;

// Takes the address parts after /abs/ or /pdf/; returns null for anything that is not an arXiv ID.
export function parseArxivId(segments: string[]): ArxivId | null {
  const raw = segments.join('/').replace(/\.pdf$/i, '');
  const current = raw.match(NEW_ID);
  if (current) return { id: current[1], versioned: raw };
  const old = raw.match(OLD_ID);
  if (!old) return null;
  const id = `${old[1]}/${old[2]}`; // the subject class is not part of the ID
  return { id, versioned: `${id}${old[3] ?? ''}` };
}
