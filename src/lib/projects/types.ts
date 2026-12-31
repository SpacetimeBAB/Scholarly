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

// A new preprint from a nearby university, shown when there are few grants
export type NearbyPreprint = {
  id: string; // OpenAlex work id, opens in the Papers reader
  title: string;
  author: string; // the first author at the nearby university
  others: boolean; // whether there are more authors
  institution: string;
  date: string; // "Mar 2026"
  distanceKm: number;
};

// A paper the grant produced. `workId` is set when it can open inside Scholarly; `url` is the publisher otherwise.
export type ProjectPublication = { title: string; year: number | null; venue: string | null; workId: string | null; url: string | null; free: boolean };

// A profile that might be a person on a grant: same name, same university
export type ProfileMatch = { id: string; name: string; field: string; works: number };

// Someone on a project. `lookup` says whether clicking the name can search for their profile.
export type ProjectPerson = { name: string; lead: boolean; lookup: boolean };

// What that search finds. `researcherId` is set only when we are confident which OpenAlex author they are;
// otherwise `matches` holds the profiles the student can choose from (possibly none).
export type PersonLookup = { researcherId: string | null; matches: ProfileMatch[] };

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
