// Finds which university in our index a grant's institution name means. Grant databases write names their
// own way ("Regents of the University of Michigan - Ann Arbor", "Univ of North Carolina Chapel Hill").

// Short forms NIH uses
const SHORT: Record<string, string> = { univ: 'university', inst: 'institute', ctr: 'center', hosp: 'hospital', sch: 'school', coll: 'college', col: 'college', med: 'medical', hlth: 'health', sci: 'science', scis: 'sciences', tx: 'texas' };

// Puts two spellings of one name in the same shape
function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/)
    .filter((word) => word && !['the', 'at', 'in', 'and'].includes(word))
    .map((word) => SHORT[word] ?? word)
    .join(' ')
    .replace(/^(board of )?(regents|trustees|president fellows|rector visitors) of /, ''); // the legal owner in front
}

// Names that no rule can work out, with the university (or universities) each one means.
// More than one id means the name doesn't say which campus, so no profile is linked directly.
const NAMED: Array<[string[], string[]]> = [
  [['Washington University'], ['I204465549']],
  [['Purdue University'], ['I219193219']],
  [['Rutgers Biomedical and Health Sciences', 'Rutgers University New Brunswick', 'Rutgers University Newark', 'Rutgers, the State Univ of N.J.', 'Rutgers the State Univ of NJ Newark', 'Rutgers the State Univ of NJ Camden'], ['I102322142']],
  [['Georgia Tech Research Corporation'], ['I130701444']],
  [['Virginia Polytechnic Institute and State University', 'Virginia Polytechnic Inst and St Univ'], ['I859038795']],
  [['Texas A&M Engineering Experiment Station'], ['I91045830']],
  [['William Marsh Rice University'], ['I74775410']],
  [['College of William and Mary'], ['I16285277']],
  [['Rochester Institute of Tech'], ['I155173764']],
  [['Harvard Medical School'], ['I136199984']],
  [['Weill Medical Coll of Cornell Univ'], ['I4387153466']],
  [['SUNY at Buffalo', 'State University of New York at Buffalo'], ['I63190737']],
  [['SUNY at Stony Brook', 'State University New York Stony Brook', 'State University of New York at Stony Brook'], ['I59553526']],
  [['SUNY at Albany', 'State University of New York at Albany'], ['I392282']],
  [['SUNY at Binghamton', 'State University of New York at Binghamton'], ['I123946342']],
  [['Univ of Massachusetts Med Sch Worcester'], ['I166722992']],
  [['University of Texas Hlth Sci Ctr Houston'], ['I919571938']],
  [['University of Texas Med Br Galveston'], ['I55302922']],
  [['University of Tennessee Knoxville'], ['I75027704']],
  [['University of Tennessee Health Sci Ctr'], ['I160606119']],
  // Which campus is not said
  [['Texas A&M University Health Science Ctr'], ['I91045830', 'I125029298']],
  [['University of Colorado'], ['I188538660', 'I921990950', 'I51713134', 'I888729015']],
  [['University of Colorado at Denver'], ['I921990950', 'I51713134']],
  [['Indiana University', 'Trustees of Indiana University'], ['I592451', 'I4210119109', 'I4388446366', 'I4394709130']],
  // LSU's health science centers are not in our list; the campuses with similar names are different schools
  [['Louisiana State Univ HSC Shreveport', 'LSU Health Sciences Center', 'Louisiana State University Health Sciences Center', 'Louisiana State University Health Sciences Center Shreveport', 'Louisiana State University Health Sciences Center New Orleans'], []],
];
const BY_NAME = new Map(NAMED.flatMap(([names, ids]) => names.map((name) => [fold(name), ids] as const)));
export const NAMED_IDS = NAMED.flatMap(([, ids]) => ids); // for the spec that checks they are all in the index

const SUNY_SYSTEM = 'I1327163397';

// The university a grant's institution name refers to: none, one, or several when the name could be any of them.
// Otherwise it is an exact name, or the longest one the grant's name starts with.
export function matchInstitutions<T extends { id: string; name: string }>(name: string, index: T[]): T[] {
  const wanted = fold(name);
  const named = BY_NAME.get(wanted);
  if (named) return index.filter((entry) => named.includes(entry.id));
  let best: T | null = null;
  let length = 0;
  for (const entry of index) {
    const candidate = fold(entry.name);
    // A system's name in front of more words means one of its campuses, not the system office
    if (entry.id === SUNY_SYSTEM && wanted !== candidate) continue;
    if ((wanted === candidate || wanted.startsWith(`${candidate} `)) && candidate.length > length) { best = entry; length = candidate.length; }
  }
  return best ? [best] : [];
}
