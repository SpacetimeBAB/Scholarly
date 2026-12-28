// Looks up a researcher's public work address for the email composer. Asked for when it opens; never saved or cached.
import { NextRequest, NextResponse } from 'next/server';
import { requireApiAccess } from '../../../../../lib/api/guard';
import { OpenAlexError } from '../../../../../lib/openalex/client';
import { findEmail } from '../../../../../lib/researchers/find-email';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Tighter limits than other lookups, so addresses can't be collected in bulk
  const auth = await requireApiAccess('researcher-email', 10, 5);
  if (auth.response) return auth.response;
  const { id } = await params;
  if (!/^A\d+$/.test(id)) return NextResponse.json({ error: 'Invalid researcher id.' }, { status: 400 });
  try {
    return NextResponse.json({ found: await findEmail(id) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof OpenAlexError) return NextResponse.json({ error: 'Research data is temporarily unavailable.' }, { status: 502 });
    throw error;
  }
}
