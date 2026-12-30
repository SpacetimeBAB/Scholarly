import { NextRequest, NextResponse } from 'next/server';
import { requireApiAccess } from '../../../../../lib/api/guard';
import { OpenAlexError, OUT_OF_BUDGET_MESSAGE } from '../../../../../lib/openalex/client';
import { grantPublications } from '../../../../../lib/projects/publications';

export const maxDuration = 30;

// Fetches the papers produced by one grant
export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAccess('project-papers', 40, 20);
  if (auth.response) return auth.response;
  const { id } = await context.params;
  if (!/^(nsf|nih)-\d{1,12}$/.test(id)) return NextResponse.json({ error: 'Project id is invalid.' }, { status: 400 });
  try {
    return NextResponse.json({ publications: await grantPublications(id) });
  } catch (error) {
    if (error instanceof OpenAlexError && error.outOfBudget) return NextResponse.json({ error: OUT_OF_BUDGET_MESSAGE }, { status: 503 });
    return NextResponse.json({ error: 'Publications could not be loaded. Try again in a minute.' }, { status: 502 });
  }
}
