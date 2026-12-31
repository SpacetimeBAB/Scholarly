// Looks up a researcher's public work address for the email composer. Asked for when it opens; never saved or cached.
// Only for accounts that have passed the age and Terms steps.
import { NextRequest, NextResponse } from 'next/server';
import { requireCheckedUser } from '../../../../../lib/api/guard';
import { OpenAlexError } from '../../../../../lib/openalex/client';
import { findEmail } from '../../../../../lib/researchers/find-email';
import { fail } from '../../../../../lib/api/errors';
import { isResearcherId } from '../../../../../lib/openalex/id';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Tighter limits than other lookups, so addresses can't be collected in bulk
  const auth = await requireCheckedUser('researcher-email', 10);
  if (auth.response) return auth.response;
  const { id } = await params;
  if (!isResearcherId(id)) return fail('Invalid researcher id.', 400);
  try {
    return NextResponse.json({ found: await findEmail(id) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof OpenAlexError) return fail('Research data is temporarily unavailable.', 502);
    throw error;
  }
}
