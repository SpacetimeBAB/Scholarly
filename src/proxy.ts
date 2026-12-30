import { type NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from './lib/auth/get-user';
import { gmailSendClientId } from './lib/gmail-config';
import { buildCsp } from './lib/security/csp';
import { createClient } from './utils/supabase/middleware';

// Research endpoints and screens that work without an account (local-only mode). Saved-* and anything personal stay gated.
const PUBLIC_API = [/^\/api\/ask$/, /^\/api\/recommendations$/, /^\/api\/papers$/, /^\/api\/places$/, /^\/api\/researchers\/[^/]+$/, /^\/api\/projects(\/[^/]+(\/publications)?)?$/, /^\/api\/saved-papers\/enrich$/, /^\/api\/papers\/foundational$/, /^\/api\/papers\/recommended$/, /^\/api\/papers\/suggest$/, /^\/api\/papers\/W\d+(\/pdf)?$/i];

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV !== 'production',
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    ai: Boolean(process.env.ANTHROPIC_API_KEY), // a student's own key talks to Anthropic from the page
    gmailSend: gmailSendClientId() !== null,
    turnstile: Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY),
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const { supabase, response } = createClient(request, requestHeaders);
  const user = await getAuthUser(supabase);

  let finalResponse = response;
  if (!user && request.nextUrl.pathname.startsWith('/api/') && !PUBLIC_API.some((re) => re.test(request.nextUrl.pathname))) {
    finalResponse = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  finalResponse.headers.set(
    process.env.CSP_REPORT_ONLY === '1' ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy',
    csp,
  );
  if (process.env.CSP_REPORT_ONLY === '1') {
    finalResponse.headers.delete('Content-Security-Policy');
  }
  finalResponse.headers.set('x-nonce', nonce);
  return finalResponse;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|maplibre/|.*\\.).*)'],
};