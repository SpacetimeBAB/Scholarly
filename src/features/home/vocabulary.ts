// Words that replace scribbles as a visitor makes progress, chosen by their research field.
export const VOCABULARY: Record<string, string[]> = {
  physics: ['quantum chromodynamics', 'black holes', 'dark energy', 'entanglement', 'gravitational waves', 'neutrinos', 'superconductors', 'spacetime', 'Higgs boson', 'plasma', 'thermodynamics', 'relativity'],
  biology: ['CRISPR', 'mitochondria', 'natural selection', 'protein folding', 'genome', 'ecosystems', 'neurons', 'microbiome', 'photosynthesis', 'epigenetics', 'virology', 'evolution'],
  chemistry: ['catalysis', 'covalent bonds', 'spectroscopy', 'polymers', 'electrolysis', 'organic synthesis', 'crystallography', 'enzymes', 'isotopes', 'redox', 'nanomaterials', 'kinetics'],
  'computer science': ['neural networks', 'cryptography', 'algorithms', 'distributed systems', 'compilers', 'computer vision', 'graph theory', 'machine learning', 'databases', 'complexity', 'quantum computing', 'robotics'],
  mathematics: ['topology', 'prime numbers', 'differential equations', 'group theory', 'manifolds', 'probability', 'combinatorics', 'number theory', 'linear algebra', 'chaos theory', 'proofs', 'fractals'],
  engineering: ['control systems', 'finite elements', 'fluid dynamics', 'semiconductors', 'materials science', 'signal processing', 'aerodynamics', 'batteries', 'sensors', 'structures', 'thermal design', 'robotics'],
  psychology: ['cognition', 'memory', 'neuroplasticity', 'perception', 'attention', 'developmental psychology', 'bias', 'emotion', 'learning', 'sleep research', 'motivation', 'behavior'],
  sociology: ['social networks', 'inequality', 'demography', 'urban studies', 'culture', 'migration', 'institutions', 'collective behavior', 'education', 'public policy', 'ethnography', 'trust'],
  general: ['hypothesis', 'peer review', 'methodology', 'data analysis', 'replication', 'literature review', 'experiment', 'citation', 'theory', 'evidence', 'observation', 'discovery'],
};

const RULES: Array<[RegExp, string]> = [
  [/phys|quantum|cosmo|astro|dark (energy|matter)|relativ|particle|gravity|plasma/, 'physics'],
  [/bio|gene|cell|neuro|ecolog|medic|disease|virus|crispr/, 'biology'],
  [/chem|molecul|catal|polymer/, 'chemistry'],
  [/comput|software|machine learning|\bai\b|algorithm|cyber|data science|\bcs\b/, 'computer science'],
  [/math|statistic|topolog|algebra|calculus/, 'mathematics'],
  [/engineer|robot|mechanic|electric|aerospace|material/, 'engineering'],
  [/psych|cogniti|behavio/, 'psychology'],
  [/sociolog|econom|anthropolog|political|social/, 'sociology'],
];

const match = (text: string | null) => RULES.find(([pattern]) => pattern.test((text ?? '').toLowerCase()))?.[1];

/** Which word list a research area belongs to: by its field, else by its subfield, else the general one. */
export function vocabularyKey(field: string | null, subfield: string | null = null): string {
  return match(field) ?? match(subfield) ?? 'general';
}

export function vocabularyFor(field: string | null): string[] {
  return VOCABULARY[vocabularyKey(field)];
}
