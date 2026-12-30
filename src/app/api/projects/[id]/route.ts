import { NextRequest, NextResponse } from 'next/server';
import { requireApiAccess } from '../../../../lib/api/guard';
import { getInstitutionIndex } from '../../../../lib/recommendations/institution-index';
import { matchInstitutions } from '../../../../lib/projects/institutions';
import { grantPoint } from '../../../../lib/projects/nearby';
import { grantById } from '../../../../lib/projects/sources';
import type { ProjectDetail } from '../../../../lib/projects/types';

export const maxDuration = 30;
const MOST_LOOKED_UP = 8; // people per project who can be matched to a researcher profile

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

  // Names are only matched to profiles when clicked (people/[index]), which takes a university we recognize
  const known = matchInstitutions(grant.institution, await getInstitutionIndex()).length > 0;
  const people = grant.people.map((person, i) => ({ name: person.name, lead: person.lead, lookup: known && i < MOST_LOOKED_UP }));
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
