import { type NextRequest, NextResponse } from 'next/server';
import { buildCsp } from './lib/security/csp';
import { createClient } from './utils/supabase/middleware';

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV !== 'production',
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const { supabase, response } = createClient(request, requestHeaders);
  let user = null;
  try {
    const claimsResult = await supabase.auth.getClaims();
    user = claimsResult.data?.claims?.sub ? { id: claimsResult.data.claims.sub } : null;
  } catch {
    user = null;
  }
  if (!user) user = (await supabase.auth.getUser()).data.user;

  let finalResponse = response;
  if (!user && request.nextUrl.pathname.startsWith('/api/')) {
    finalResponse = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  } else if (!user && (request.nextUrl.pathname === '/dashboard' ||
    request.nextUrl.pathname.startsWith('/dashboard/') ||
    request.nextUrl.pathname.startsWith('/login/signup-interests/'))) {
    finalResponse = NextResponse.redirect(new URL('/', request.url));
  } else if (!user) {
    finalResponse = response;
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