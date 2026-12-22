// Words that replace scribbles as a visitor makes progress, chosen by their research field.
/** How many words can ever be deciphered; each list has half as many, so none appears more than twice. */
export const MAX_WORDS = 48;

export const VOCABULARY: Record<string, string[]> = {
  physics: ['quantum chromodynamics', 'black holes', 'dark energy', 'entanglement', 'gravitational waves', 'neutrinos', 'superconductors', 'spacetime', 'Higgs boson', 'plasma', 'thermodynamics', 'relativity', 'quarks', 'dark matter', 'superfluids', 'antimatter', 'cosmology', 'string theory', 'lasers', 'magnetism', 'optics', 'fusion', 'wormholes', 'photons'],
  biology: ['CRISPR', 'mitochondria', 'natural selection', 'protein folding', 'genome', 'ecosystems', 'neurons', 'microbiome', 'photosynthesis', 'epigenetics', 'virology', 'evolution', 'stem cells', 'immunology', 'proteins', 'RNA', 'chromosomes', 'enzymes', 'speciation', 'mycology', 'biodiversity', 'antibodies', 'synapses', 'metabolism'],
  chemistry: ['catalysis', 'covalent bonds', 'spectroscopy', 'polymers', 'electrolysis', 'organic synthesis', 'crystallography', 'enzymes', 'isotopes', 'redox', 'nanomaterials', 'kinetics', 'acid–base', 'molecules', 'electrons', 'titration', 'reaction rates', 'alloys', 'chirality', 'surfactants', 'photochemistry', 'ligands', 'orbitals', 'synthesis'],
  'computer science': ['neural networks', 'cryptography', 'algorithms', 'distributed systems', 'compilers', 'computer vision', 'graph theory', 'machine learning', 'databases', 'complexity', 'quantum computing', 'robotics', 'operating systems', 'networks', 'encryption', 'data structures', 'recursion', 'simulation', 'cybersecurity', 'parallelism', 'type theory', 'language models', 'computability', 'open source'],
  mathematics: ['topology', 'prime numbers', 'differential equations', 'group theory', 'manifolds', 'probability', 'combinatorics', 'number theory', 'linear algebra', 'chaos theory', 'proofs', 'fractals', 'graph theory', 'calculus', 'geometry', 'set theory', 'statistics', 'knot theory', 'optimization', 'logic', 'vector spaces', 'game theory', 'complex numbers', 'symmetry'],
  engineering: ['control systems', 'finite elements', 'fluid dynamics', 'semiconductors', 'materials science', 'signal processing', 'aerodynamics', 'batteries', 'sensors', 'structures', 'thermal design', 'robotics', 'circuits', 'turbines', 'biomechanics', 'prototyping', 'thermodynamics', 'hydraulics', 'microchips', 'composites', 'propulsion', 'acoustics', 'nanotechnology', 'mechatronics'],
  psychology: ['cognition', 'memory', 'neuroplasticity', 'perception', 'attention', 'developmental psychology', 'bias', 'emotion', 'learning', 'sleep research', 'motivation', 'behavior', 'consciousness', 'decision making', 'language', 'stress', 'habits', 'social psychology', 'reasoning', 'creativity', 'reward', 'identity', 'empathy', 'neuroimaging'],
  sociology: ['social networks', 'inequality', 'demography', 'urban studies', 'culture', 'migration', 'institutions', 'collective behavior', 'education', 'public policy', 'ethnography', 'trust', 'globalization', 'social class', 'gender studies', 'institutional trust', 'labor', 'health policy', 'censuses', 'religion', 'family', 'mass media', 'governance', 'mobility'],
  earth: ['climate', 'glaciers', 'plate tectonics', 'ocean currents', 'carbon cycle', 'volcanoes', 'aquifers', 'erosion', 'atmosphere', 'fossils', 'seismology', 'coral reefs', 'permafrost', 'minerals', 'watersheds', 'sea level', 'drought', 'monsoons', 'sediments', 'emissions', 'conservation', 'hydrology', 'paleoclimate', 'biosphere'],
  energy: ['photovoltaics', 'battery cells', 'fusion', 'fission', 'power grid', 'wind turbines', 'fuel cells', 'hydrogen', 'geothermal', 'hydropower', 'reactors', 'solar cells', 'supercapacitors', 'efficiency', 'biofuels', 'heat pumps', 'energy storage', 'isotopes', 'tokamaks', 'electrolytes', 'perovskites', 'transmission', 'carbon capture', 'tidal power'],
  agriculture: ['crop yields', 'soil health', 'irrigation', 'photosynthesis', 'plant breeding', 'food safety', 'fermentation', 'fisheries', 'pollinators', 'nitrogen cycle', 'agroforestry', 'seed banks', 'pest control', 'nutrition', 'compost', 'aquaculture', 'hydroponics', 'livestock', 'germination', 'food security', 'rhizosphere', 'orchards', 'crop rotation', 'food chemistry'],
  linguistics: ['syntax', 'phonetics', 'semantics', 'morphology', 'phonology', 'pragmatics', 'dialects', 'bilingualism', 'etymology', 'corpora', 'prosody', 'grammar', 'discourse', 'sign languages', 'translation', 'language change', 'word order', 'vowel shifts', 'intonation', 'lexicon', 'writing systems', 'typology', 'sociolinguistics', 'speech sounds'],
  general: ['hypothesis', 'peer review', 'methodology', 'data analysis', 'replication', 'literature review', 'experiment', 'citation', 'theory', 'evidence', 'observation', 'discovery', 'research question', 'variables', 'fieldwork', 'abstract', 'findings', 'dataset', 'control group', 'correlation', 'preprint', 'journal', 'conference', 'laboratory'],
};

const RULES: Array<[RegExp, string]> = [
  [/phys|quantum|cosmo|astro|dark (energy|matter)|relativ|particle|gravity|plasma/, 'physics'],
  [/linguist|language acquisition|phonetic/, 'linguistics'],
  [/energy|solar|batter|nuclear/, 'energy'],
  [/agricultur|\bfood\b|soil|aquacultur|plant science/, 'agriculture'],
  [/earth|environment|climat|geolog|ocean|sustainab/, 'earth'],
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
