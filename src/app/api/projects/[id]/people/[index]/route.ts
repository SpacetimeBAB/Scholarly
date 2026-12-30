import { NextResponse } from 'next/server';
import { requireApiAccess } from '../../../../../../lib/api/guard';
import { fetchOpenAlex, OpenAlexError, OUT_OF_BUDGET_MESSAGE } from '../../../../../../lib/openalex/client';
import { matchInstitutions } from '../../../../../../lib/projects/institutions';
import { matchAuthor, type AuthorHit } from '../../../../../../lib/projects/map';
import { grantById } from '../../../../../../lib/projects/sources';
import type { PersonLookup } from '../../../../../../lib/projects/types';
import { getInstitutionIndex } from '../../../../../../lib/recommendations/institution-index';
import { isRemoved } from '../../../../../../lib/removed';

export const maxDuration = 30;

const SEARCHED = 50; // records read per name; common names have many

// Looks up which researcher profile belongs to one person on a grant, when a student clicks their name.
// The address names a place on the grant's own list, so this can't be used to search any name.
export async function GET(_request: Request, context: { params: Promise<{ id: string; index: string }> }) {
  const auth = await requireApiAccess('project-person', 40, 20);
  if (auth.response) return auth.response;
  const { id, index } = await context.params;
  if (!/^(nsf|nih)-\d{1,12}$/.test(id) || !/^\d{1,2}$/.test(index)) return NextResponse.json({ error: 'Project id is invalid.' }, { status: 400 });
  let grant;
  try {
    grant = await grantById(id);
  } catch {
    return NextResponse.json({ error: 'Grant data is temporarily unavailable. Try again in a minute.' }, { status: 502 });
  }
  const person = grant?.people[Number(index)];
  if (!grant || !person) return NextResponse.json({ error: 'This person was not found.' }, { status: 404 });
  const universities = matchInstitutions(grant.institution, await getInstitutionIndex()).map((u) => u.id);
  if (!universities.length) return NextResponse.json({ researcherId: null, matches: [] } satisfies PersonLookup);

  try {
    const response = await fetchOpenAlex('authors', 'authors', { search: person.name, filter: `affiliations.institution.id:${universities.join('|')}`, 'per-page': String(SEARCHED), select: 'id,display_name,works_count,last_known_institutions,topics' }, { next: { revalidate: 86400 } });
    const reply = await response.json() as { meta?: { count?: number }; results?: AuthorHit[] };
    const found = matchAuthor(person.name, universities, reply.results ?? [], (reply.meta?.count ?? 0) > SEARCHED);
    // No profile link, sure or possible, for someone who asked not to be shown
    const result: PersonLookup = isRemoved(found.researcherId)
      ? { researcherId: null, matches: [] }
      : { ...found, matches: found.matches.filter((match) => !isRemoved(match.id)) };
    return NextResponse.json(result);
  } catch (error) {
    const spent = error instanceof OpenAlexError && error.outOfBudget;
    return NextResponse.json({ error: spent ? OUT_OF_BUDGET_MESSAGE : 'Couldn’t look up this profile.' }, { status: spent ? 503 : 502 });
  }
}
