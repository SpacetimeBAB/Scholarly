import 'server-only';
import institutions from '../../../data/openalex-institutions.json';

export type IndexedInstitution = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  works_count: number;
};

export function getInstitutionIndex(): Promise<IndexedInstitution[]> {
  return Promise.resolve(institutions as IndexedInstitution[]);
}

export { openAlexId } from '../openalex/id';
