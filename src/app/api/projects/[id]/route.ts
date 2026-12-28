import { NextRequest, NextResponse } from 'next/server';
import { requireApiAccess } from '../../../../lib/api/guard';
import { getInstitutionIndex } from '../../../../lib/recommendations/institution-index';
import { fetchOpenAlex } from '../../../../lib/openalex/client';
import { matchAuthor, matchInstitution } from '../../../../lib/projects/map';
import { isRemoved } from '../../../../lib/removed';
import { grantPoint } from '../../../../lib/projects/nearby';
import { grantById } from '../../../../lib/projects/sources';
import type { ProjectDetail } from '../../../../lib/projects/types';

export const maxDuration = 30;
const MOST_LOOKED_UP = 8; // people matched to a researcher profile per project

// Looks up which researcher profile belongs to a person on a grant; null when it is not clear
async function findResearcher(name: string, institutionId: string): Promise<string | null> {
  try {
    const response = await fetchOpenAlex('authors', 'authors', { search: name, filter: `affiliations.institution.id:${institutionId}`, 'per-page': '10', select: 'id,display_name,works_count' }, { next: { revalidate: 86400 } });
    const match = matchAuthor(name, (await response.json() as { results?: Parameters<typeof matchAuthor>[1] }).results ?? []);
    return isRemoved(match) ? null : match; // no profile link for someone who asked not to be shown
  } catch {
    return null; // the page still links to the name search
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

  const university = matchInstitution(grant.institution, await getInstitutionIndex());
  const people = await Promise.all(grant.people.map(async (person, i) => ({
    ...person,
    researcherId: university && i < MOST_LOOKED_UP ? await findResearcher(person.name, university.id) : null,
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
