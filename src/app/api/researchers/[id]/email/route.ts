// Looks up a researcher's public work address for the email composer. Asked for when it opens; never saved or cached.
// Only for accounts that have passed the age and Terms steps.
import { NextRequest, NextResponse } from 'next/server';
import { signUpDone } from '../../../../../features/account/age';
import { requireApiUser } from '../../../../../lib/api/guard';
import { OpenAlexError } from '../../../../../lib/openalex/client';
import { findEmail } from '../../../../../lib/researchers/find-email';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Tighter limits than other lookups, so addresses can't be collected in bulk
  const auth = await requireApiUser('researcher-email', 10);
  if (auth.response) return auth.response;
  // Read from the account itself, so an answer given a moment ago counts
  const { data } = await auth.supabase.auth.getUser();
  if (!signUpDone(data.user)) return NextResponse.json({ error: 'Finish signing up first.' }, { status: 403 });
  const { id } = await params;
  if (!/^A\d+$/.test(id)) return NextResponse.json({ error: 'Invalid researcher id.' }, { status: 400 });
  try {
    return NextResponse.json({ found: await findEmail(id) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof OpenAlexError) return NextResponse.json({ error: 'Research data is temporarily unavailable.' }, { status: 502 });
    throw error;
  }
}
