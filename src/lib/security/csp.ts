type CspOptions = {
  nonce: string;
  isDev: boolean;
  supabaseUrl: string;
  /** Who may frame the page: 'none' everywhere except the reader's PDF route. */
  frameAncestors?: string;
  /** 'none' everywhere except the reader page, whose PDF viewer needs 'self'. */
  objectSrc?: string;
  /** AI is switched on, so a page may call Anthropic with the student's own key. */
  ai?: boolean;
  /** Sending through Gmail is switched on, so a page may load Google's permission window. */
  gmailSend?: boolean;
  /** The sign-up "are you a person" check is switched on, so a page may load Cloudflare's Turnstile. */
  turnstile?: boolean;
};

export function buildCsp({ nonce, isDev, supabaseUrl, frameAncestors = "'none'", objectSrc = "'none'", ai = false, gmailSend = false, turnstile = false }: CspOptions): string {
  const supabaseOrigin = new URL(supabaseUrl).origin;
  const connectSources = [
    "'self'",
    supabaseOrigin,
    "https://api.maptiler.com",
    "https://gmail.googleapis.com", // Gmail send (only when the student connects their own Gmail)
    ...(ai ? ["https://api.anthropic.com"] : []),
    ...(gmailSend ? ["https://accounts.google.com/gsi/"] : []),
    ...(isDev ? ["ws://localhost:*"] : []),
  ];

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}${gmailSend ? " https://accounts.google.com/gsi/client" : ""}${turnstile ? " https://challenges.cloudflare.com" : ""}`,
    "style-src 'self' 'unsafe-inline' https://api.maptiler.com",
    "img-src 'self' data: blob: https://api.maptiler.com",
    "font-src 'self'",
    `connect-src ${connectSources.join(" ")}`,
    "worker-src 'self'",
    `frame-src 'self' blob:${gmailSend ? " https://accounts.google.com/gsi/" : ""}${turnstile ? " https://challenges.cloudflare.com" : ""}`,
    `object-src ${objectSrc}`,
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");
}
