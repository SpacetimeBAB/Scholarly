// Shared shapes for research projects (active US grants) shown under "Nearby research".
export type ProjectSource = 'NSF' | 'NIH';

// One row of the Nearby research list
export type ProjectSummary = {
  id: string; // "nsf-2629597" or "nih-11144544"
  source: ProjectSource;
  title: string; // the real grant title
  institution: string;
  lead: string; // the lead professor's name
  distanceKm: number;
};

// Someone on a project. `researcherId` is set only when we are confident which OpenAlex author they are.
export type ProjectPerson = { name: string; lead: boolean; researcherId: string | null };

// Everything the project page shows
export type ProjectDetail = {
  id: string;
  source: ProjectSource;
  title: string;
  summary: string[]; // paragraphs of the grant abstract
  institution: string;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  startYear: number | null;
  ends: string | null; // "May 2027"
  active: boolean; // false once the end date has passed (an old link)
  url: string; // the official grant page
  people: ProjectPerson[];
};
