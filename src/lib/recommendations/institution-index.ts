import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export type IndexedInstitution = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  works_count: number;
};

let institutionIndexPromise: Promise<IndexedInstitution[]> | null = null;

export function getInstitutionIndex(): Promise<IndexedInstitution[]> {
  institutionIndexPromise ??= readFile(path.join(process.cwd(), 'data/openalex-institutions.json'), 'utf8')
    .then((contents) => JSON.parse(contents) as IndexedInstitution[]);
  return institutionIndexPromise;
}

export function openAlexId(value: string): string {
  return value.split('/').filter(Boolean).pop() ?? value;
}
