import { NextRequest, NextResponse } from 'next/server';
import { requireApiAccess } from '../../../../lib/api/guard';
import { getInstitutionIndex } from '../../../../lib/recommendations/institution-index';
import { fetchOpenAlex } from '../../../../lib/openalex/client';
import { matchInstitutions } from '../../../../lib/projects/institutions';
import { matchAuthor, type AuthorHit } from '../../../../lib/projects/map';
import { isRemoved } from '../../../../lib/removed';
import { grantPoint } from '../../../../lib/projects/nearby';
import { grantById } from '../../../../lib/projects/sources';
import type { ProjectDetail } from '../../../../lib/projects/types';

export const maxDuration = 30;
const MOST_LOOKED_UP = 8; // people matched to a researcher profile per project
const NO_MATCH = { researcherId: null, matches: [] };

const SEARCHED = 50; // records read per name; common names have many

// Looks up which researcher profile belongs to a person on a grant, or the profiles they might be
async function findResearcher(name: string, institutionIds: string[]): Promise<ReturnType<typeof matchAuthor>> {
  try {
    const response = await fetchOpenAlex('authors', 'authors', { search: name, filter: `affiliations.institution.id:${institutionIds.join('|')}`, 'per-page': String(SEARCHED), select: 'id,display_name,works_count,last_known_institutions,topics' }, { next: { revalidate: 86400 } });
    const reply = await response.json() as { meta?: { count?: number }; results?: AuthorHit[] };
    const found = matchAuthor(name, institutionIds, reply.results ?? [], (reply.meta?.count ?? 0) > SEARCHED);
    // No profile link, sure or possible, for someone who asked not to be shown
    if (isRemoved(found.researcherId)) return NO_MATCH;
    return { ...found, matches: found.matches.filter((match) => !isRemoved(match.id)) };
  } catch {
    return NO_MATCH; // the page still links to the name search
  }
}

// Fetches one project: summary, where it happens and who is on it
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAccess('project', 40, 20);
  if (auth.response) return auth.response;
  const { id } = await context.params;
  if (!/^(nsf|nih)-\d{1,12}$/.test(id)) return NextResponse.json({ error: 'Project id is invalid.' }, { status: 400 });
  let grant;
  try {
    grant = await grantById(id);
  } catch {
    return NextResponse.json({ error: 'Grant data is temporarily unavailable. Try again in a minute.' }, { status: 502 });
  }
  if (!grant) return NextResponse.json({ error: 'This project was not found.' }, { status: 404 });

  const universities = matchInstitutions(grant.institution, await getInstitutionIndex()).map((u) => u.id);
  const people = await Promise.all(grant.people.map(async (person, i) => ({
    ...person,
    ...(universities.length && i < MOST_LOOKED_UP ? await findResearcher(person.name, universities) : NO_MATCH),
  })));
  const point = grantPoint(grant);
  const start = new Date(grant.startDate);
  const end = new Date(grant.endDate);
  const detail: ProjectDetail = {
    id: grant.id, source: grant.source, title: grant.title, institution: grant.institution, city: grant.city, state: grant.state, url: grant.url,
    summary: grant.abstract.split(/\n+/).map((line) => line.trim()).filter(Boolean),
    latitude: point?.latitude ?? null, longitude: point?.longitude ?? null,
    startYear: Number.isNaN(start.getTime()) ? null : start.getUTCFullYear(),
    ends: Number.isNaN(end.getTime()) ? null : end.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    active: !(end.getTime() < Date.now()),
    people,
  };
  return NextResponse.json(detail);
}
