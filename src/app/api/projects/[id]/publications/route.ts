import { NextRequest, NextResponse } from 'next/server';
import { requireApiAccess } from '../../../../../lib/api/guard';
import { fail, projectLookupError } from '../../../../../lib/api/errors';
import { grantPublications } from '../../../../../lib/projects/publications';
import { isProjectId } from '../../../../../lib/projects/id';

export const maxDuration = 30;

// Fetches the papers produced by one grant
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAccess('project-papers', 40, 20);
  if (auth.response) return auth.response;
  const { id } = await context.params;
  if (!isProjectId(id)) return fail('Project id is invalid.', 400);
  try {
    return NextResponse.json({ publications: await grantPublications(id) });
  } catch (error) {
    return projectLookupError(error, 'Publications could not be loaded. Try again in a minute.');
  }
}
