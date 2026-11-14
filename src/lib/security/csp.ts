type CspOptions = {
  nonce: string;
  isDev: boolean;
  supabaseUrl: string;
};

export function buildCsp({ nonce, isDev, supabaseUrl }: CspOptions): string {
  const supabaseOrigin = new URL(supabaseUrl).origin;
  const connectSources = [
    "'self'",
    supabaseOrigin,
    "https://api.maptiler.com",
    ...(isDev ? ["ws://localhost:*"] : []),
  ];

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://api.maptiler.com",
    "img-src 'self' data: blob: https://api.maptiler.com",
    "font-src 'self'",
    `connect-src ${connectSources.join(" ")}`,
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
