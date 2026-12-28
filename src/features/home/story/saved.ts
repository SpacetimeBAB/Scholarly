// Real results saved once for Home's demos, so visitors cause no searches. Nothing here is made up.
// Sources: NSF Award Search (grants), OpenAlex (researchers and the paper), campus positions from the us-colleges list.
import { isRemoved } from '../../../lib/removed';

export const SAVED_ON = 'Dec 28, 2026';

export const YOU = { name: 'Miami', lat: 25.775163, lng: -80.208615 };

export type SavedResearcher = {
  id: string; // OpenAlex author id, checked against the removal list
  name: string;
  university: string;
  short: string; // map label
  lat: number;
  lng: number;
  fields: string[];
  papers: { title: string; year: number }[];
};

const RESEARCHERS: SavedResearcher[] = [
  {
    id: 'A5082814422', name: 'Rafael I. Nepomechie', university: 'University of Miami', short: 'UM', lat: 25.720406, lng: -80.27645,
    fields: ['Quantum many-body systems', 'Black holes and theoretical physics'],
    papers: [{ title: 'Preparing multi-qudit states in a definite-weight subspace', year: 2026 }, { title: 'Para families of orthogonal polynomials', year: 2026 }],
  },
  {
    id: 'A5007848920', name: 'Wim Cosyn', university: 'Florida International University', short: 'FIU', lat: 25.757111, lng: -80.377591,
    fields: ['Quantum chromodynamics', 'Nuclear physics'],
    papers: [{ title: 'Quantum stress and torsion distributions in the deuteron', year: 2026 }, { title: 'Polarization options in inclusive DIS off tensor polarized deuteron', year: 2025 }],
  },
  {
    id: 'A5044564542', name: 'Jonathan S. Engle', university: 'Florida Atlantic University', short: 'FAU', lat: 26.372536, lng: -80.102293,
    fields: ['Quantum gravity', 'Relativity and gravitational theory'],
    papers: [{ title: 'Diffeomorphism Covariance and the Quantum Schwarzschild Interior', year: 2024 }],
  },
];

export type SavedGrant = { id: string; researcherId: string; title: string; university: string; lead: string; miles: number; summary: string; ends: string };

const GRANTS: SavedGrant[] = [
  {
    id: 'nsf-2609869', researcherId: 'A5082814422', title: 'Quantum integrability and quantum computing', university: 'University of Miami', lead: 'Rafael I Nepomechie', miles: 6, ends: 'Jul 2029',
    summary: 'Under this grant award, Professor Nepomechie will work on the simulation of quantum integrable models on quantum computers, thereby advancing the national interest in Quantum Information Science.',
  },
  {
    id: 'nsf-2239274', researcherId: 'A5007848920', title: 'Unravelling the Strong Interaction with High-Energy Nuclear Scattering', university: 'Florida International University', lead: 'Wim Cosyn', miles: 11, ends: 'Jul 2028',
    summary: 'This project studies and advances our knowledge of the strong interaction through the theoretical modeling of high-energy reactions with light nuclei.',
  },
  {
    id: 'nsf-2609790', researcherId: 'A5055050778', title: 'Probing Gauge Extensions of the Standard Model with Primordial Gravitational Waves', university: 'Barry University', lead: 'Bartosz Fornal', miles: 7, ends: 'Jul 2028',
    summary: 'Professor Fornal will involve undergraduate students in his research, providing them with the necessary skills and experience to become future researchers.',
  },
];

// Anyone who has asked to be removed is left out
export const researchers = RESEARCHERS.filter((r) => !isRemoved(r.id));
export const grants = GRANTS.filter((g) => !isRemoved(g.researcherId));

export const PAPER = {
  title: 'Gravitational wave cosmology: an introduction',
  authors: 'Grégoire Pierra and Simone Mastrogiovanni',
  year: 2025,
  license: 'CC BY 4.0',
  url: 'https://arxiv.org/abs/2507.10597',
  abstract: 'This chapter introduces gravitational wave cosmology, focusing on the use of gravitational waves as standard sirens to probe the expansion history of the Universe. It presents and explains the methodologies behind bright and dark siren analyses, including their respective data requirements and underlying assumptions. Particular attention is given to the theoretical foundations of these approaches, the statistical frameworks used to interpret gravitational-wave events, and the treatment of selection effects. Examples and applications are provided for each method, with the aim of offering a clear and accessible introduction to the tools and concepts enabling cosmological inference from gravitational-wave observations.',
};
