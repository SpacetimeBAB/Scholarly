// Real results saved once for Home's demos, so visitors cause no searches. Nothing here is made up.
// All of it follows one question, gravitational waves, so the five demos read as one student's path.
// Sources: NSF Award Search (grants), OpenAlex (researchers and the paper), campus positions from the us-colleges list.
import { isRemoved } from '../../../lib/removed';

export const SAVED_ON = 'Dec 28, 2026';

export const YOU = { name: 'Miami', lat: 25.775163, lng: -80.208615 };

export type SavedResearcher = {
  id: string; // OpenAlex author id, checked against the removal list
  also?: string[]; // other records OpenAlex holds for the same person, checked too
  name: string;
  university: string;
  short: string; // map label
  lat: number;
  lng: number;
  fields: string[];
  papers: { title: string; year: number }[];
  emailLine: string; // what the email demo says about their paper
};

const RESEARCHERS: SavedResearcher[] = [
  {
    id: 'A5055050778', also: ['A5022771348'], name: 'Bartosz Fornal', university: 'Barry University', short: 'Barry', lat: 25.878865, lng: -80.196136,
    fields: ['Gravitational waves', 'Particle physics'],
    emailLine: 'I read your 2024 paper on probing the neutrino seesaw scale with gravitational waves. I had not known that waves in space could say anything about neutrinos.',
    papers: [{ title: 'Probing the neutrino seesaw scale with gravitational waves', year: 2024 }, { title: 'Shedding light on dark sectors with gravitational waves', year: 2024 }],
  },
  {
    id: 'A5087456687', name: 'Wolfgang Tichy', university: 'Florida Atlantic University', short: 'FAU', lat: 26.372536, lng: -80.102293,
    fields: ['Gravitational waves', 'Numerical relativity'],
    emailLine: 'I read your 2025 paper, “Gravitational scattering of two neutron stars”.',
    papers: [{ title: 'Gravitational scattering of two neutron stars', year: 2025 }, { title: 'Eccentricity reduction of binary neutron star initial data with the entropy based flux limiting scheme', year: 2025 }],
  },
];

export type SavedGrant = { id: string; researcherId: string; title: string; university: string; lead: string; miles: number; summary: string; ends: string };

const GRANTS: SavedGrant[] = [
  {
    id: 'nsf-2609790', researcherId: 'A5055050778', title: 'Probing Gauge Extensions of the Standard Model with Primordial Gravitational Waves', university: 'Barry University', lead: 'Bartosz Fornal', miles: 7, ends: 'Jul 2028',
    summary: 'In his research, Professor Fornal will develop new strategies for using gravitational-wave observations to test particle-physics theories with extended symmetries at high energies that address outstanding questions in fundamental physics.',
  },
  {
    id: 'nsf-2408903', researcherId: 'A5087456687', title: 'Studies of Binary Systems in Strong Gravity', university: 'Florida Atlantic University', lead: 'Wolfgang Tichy', miles: 41, ends: 'Aug 2027',
    summary: 'It is now possible to observe gravitational waves from black hole and neutron star mergers, as well as electromagnetic counterparts in the case of neutron stars.',
  },
];

// Anyone who has asked to be removed is left out
export const researchers = RESEARCHERS.filter((r) => ![r.id, ...(r.also ?? [])].some((id) => isRemoved(id)));
export const grants = GRANTS.filter((g) => researchers.some((r) => r.id === g.researcherId));

export const PAPER = {
  title: 'Gravitational wave cosmology: an introduction',
  authors: 'Grégoire Pierra and Simone Mastrogiovanni',
  year: 2025,
  license: 'CC BY 4.0',
  url: 'https://arxiv.org/abs/2507.10597',
  abstract: 'This chapter introduces gravitational wave cosmology, focusing on the use of gravitational waves as standard sirens to probe the expansion history of the Universe. It presents and explains the methodologies behind bright and dark siren analyses, including their respective data requirements and underlying assumptions. Particular attention is given to the theoretical foundations of these approaches, the statistical frameworks used to interpret gravitational-wave events, and the treatment of selection effects. Examples and applications are provided for each method, with the aim of offering a clear and accessible introduction to the tools and concepts enabling cosmological inference from gravitational-wave observations.',
};
