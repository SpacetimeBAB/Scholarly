// Hero progress logic: how much of the homepage "paper" has been deciphered, and which field's words appear.
import type { LocalState } from '../local/store';

// Field vocabularies: words that replace scribbles as a user progresses (matched against their research area).
export const FIELD_WORDS: Record<string, string[]> = {
  physics: ['quantum chromodynamics', 'black holes', 'dark energy', 'entanglement', 'gravitational waves', 'neutrinos', 'superconductors', 'spacetime', 'Higgs boson', 'plasma', 'thermodynamics', 'relativity'],
  biology: ['CRISPR', 'mitochondria', 'natural selection', 'protein folding', 'genome', 'ecosystems', 'neurons', 'microbiome', 'photosynthesis', 'epigenetics', 'virology', 'evolution'],
  chemistry: ['catalysis', 'covalent bonds', 'spectroscopy', 'polymers', 'electrolysis', 'organic synthesis', 'molarity', 'crystallography', 'enzymes', 'isotopes', 'redox', 'nanomaterials'],
  'computer science': ['neural networks', 'cryptography', 'algorithms', 'distributed systems', 'compilers', 'computer vision', 'graph theory', 'machine learning', 'databases', 'complexity', 'quantum computing', 'robotics'],
  mathematics: ['topology', 'prime numbers', 'differential equations', 'group theory', 'manifolds', 'probability', 'combinatorics', 'number theory', 'linear algebra', 'chaos theory', 'proofs', 'fractals'],
  engineering: ['control systems', 'finite elements', 'fluid dynamics', 'semiconductors', 'robotics', 'materials science', 'signal processing', 'aerodynamics', 'batteries', 'sensors', 'structures', 'thermal design'],
  psychology: ['cognition', 'memory', 'neuroplasticity', 'behavioral science', 'perception', 'attention', 'developmental psychology', 'bias', 'emotion', 'learning', 'sleep research', 'motivation'],
  sociology: ['social networks', 'inequality', 'demography', 'urban studies', 'culture', 'migration', 'institutions', 'collective behavior', 'education', 'public policy', 'ethnography', 'trust'],
  general: ['hypothesis', 'peer review', 'methodology', 'data analysis', 'replication', 'literature review', 'experiment', 'citation', 'theory', 'evidence', 'observation', 'discovery'],
};

// Maps a free-text research area (e.g. "dark energy", "CS") to one of the vocabularies above.
export function fieldFor(area: string | null): keyof typeof FIELD_WORDS {
  const text = (area ?? '').toLowerCase();
  const rules: Array<[RegExp, keyof typeof FIELD_WORDS]> = [
    [/phys|quantum|cosmo|astro|dark (energy|matter)|relativ|particle|gravity/, 'physics'],
    [/bio|gene|cell|neuro|ecolog|medic|disease|virus|crispr/, 'biology'],
    [/chem|molecul|catal|polymer/, 'chemistry'],
    [/comput|software|machine learning|\bai\b|algorithm|cyber|data science|\bcs\b/, 'computer science'],
    [/math|statistic|topolog|algebra|calculus/, 'mathematics'],
    [/engineer|robot|mechanic|electric|aerospace|material/, 'engineering'],
    [/psych|cogniti|behavio/, 'psychology'],
    [/sociolog|econom|anthropolog|political|social/, 'sociology'],
  ];
  return rules.find(([pattern]) => pattern.test(text))?.[1] ?? 'general';
}

export const DECIPHER_FULL_SCORE = 40;
export const FOUNDER_MIN_DAYS = 60;

// Usage score: each real action counts (creating an account, emailing, reading papers, searching).
export function usageScore(progress: LocalState['progress']): number {
  return progress.account * 6 + progress.email * 8 + progress.paper_read * 3 + progress.search;
}

// Fraction (0..1) of the scribbled words that are readable.
export function decipheredFraction(progress: LocalState['progress']): number {
  return Math.min(1, usageScore(progress) / DECIPHER_FULL_SCORE);
}

// The founder's message appears only after sustained use: full score AND at least ~2 months since first visit.
export function founderMessageUnlocked(progress: LocalState['progress'], now = new Date()): boolean {
  const days = (now.getTime() - new Date(progress.firstSeen).getTime()) / 86_400_000;
  return usageScore(progress) >= DECIPHER_FULL_SCORE && days >= FOUNDER_MIN_DAYS;
}

// Small seeded random generator so the page layout is stable between renders.
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const SYLLABLES = ['ka', 'zor', 'phi', 'mu', 'tra', 'qen', 'lo', 'vis', 'dre', 'sa', 'nox', 'thy', 'ur', 'bel', 'cy', 'ga'];

// Builds the page body: lines of scribble tokens; `revealed` token slots (chosen by seed) show real field words.
export function buildHeroLines(field: keyof typeof FIELD_WORDS, fraction: number, lineCount = 9, wordsPerLine = 7): Array<Array<{ text: string; real: boolean }>> {
  const random = seeded(2026);
  const vocabulary = FIELD_WORDS[field];
  const total = lineCount * wordsPerLine;
  const slots = Array.from({ length: total }, (_, index) => index).sort(() => random() - 0.5);
  const revealCount = Math.floor(fraction * Math.min(vocabulary.length * 2, total));
  const revealed = new Set(slots.slice(0, revealCount));
  let vocabIndex = 0;
  return Array.from({ length: lineCount }, (_, line) => Array.from({ length: wordsPerLine }, (_, word) => {
    const index = line * wordsPerLine + word;
    if (revealed.has(index)) {
      const text = vocabulary[vocabIndex % vocabulary.length];
      vocabIndex += 1;
      return { text, real: true };
    }
    const length = 2 + Math.floor(random() * 3);
    return { text: Array.from({ length }, () => SYLLABLES[Math.floor(random() * SYLLABLES.length)]).join(''), real: false };
  }));
}
