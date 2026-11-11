export const OPENALEX_API = 'https://api.openalex.org';

export const OPENALEX_TIMEOUTS = {
  works: 25_000,
  authors: 12_000,
  topics: 8_000,
  'work-detail': 10_000,
} as const;

export type OpenAlexEndpoint = keyof typeof OPENALEX_TIMEOUTS;
export type OpenAlexFailureKind = 'timeout' | 'rate_limited' | 'unauthorized' | 'upstream_5xx' | 'network' | 'bad_response';

export class OpenAlexError extends Error {
  readonly kind: OpenAlexFailureKind;
  readonly status: number | null;
  readonly endpoint: OpenAlexEndpoint;

  constructor(endpoint: OpenAlexEndpoint, kind: OpenAlexFailureKind, status: number | null) {
    super(`OpenAlex ${kind} failure`);
    this.name = 'OpenAlexError';
    this.endpoint = endpoint;
    this.kind = kind;
    this.status = status;
  }
}

export function openAlexUrl(path: string, params: Record<string, string>): URL {
  const url = new URL(`${OPENALEX_API}/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  if (process.env.OPENALEX_API_KEY) url.searchParams.set('api_key', process.env.OPENALEX_API_KEY);
  return url;
}

export function formatOpenAlexFailureLog(
  endpoint: OpenAlexEndpoint,
  kind: OpenAlexFailureKind,
  status: number | null,
  durationMs: number,
): string {
  return `openalex_fail endpoint=${endpoint} kind=${kind} status=${status ?? 'none'} ms=${Math.max(0, Math.round(durationMs))}`;
}

function classifyStatus(status: number): OpenAlexFailureKind {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 429) return 'rate_limited';
  if (status >= 500 && status <= 599) return 'upstream_5xx';
  return 'bad_response';
}

function logFailure(endpoint: OpenAlexEndpoint, kind: OpenAlexFailureKind, status: number | null, startedAt: number) {
  console.error(formatOpenAlexFailureLog(endpoint, kind, status, performance.now() - startedAt));
}

async function waitForRateLimitRetry() {
  await new Promise((resolve) => setTimeout(resolve, 350 + Math.random() * 100));
}

export async function fetchOpenAlex(
  endpoint: OpenAlexEndpoint,
  path: string,
  params: Record<string, string>,
  init: RequestInit & { next?: { revalidate: number } } = {},
): Promise<Response> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const startedAt = performance.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), OPENALEX_TIMEOUTS[endpoint]);
    try {
      const response = await fetch(openAlexUrl(path, params), { ...init, signal: controller.signal });
    if (response.ok) {
      try {
        await response.clone().json();
      } catch {
        logFailure(endpoint, 'bad_response', response.status, startedAt);
        throw new OpenAlexError(endpoint, 'bad_response', response.status);
      }
      return response;
    }
      const kind = classifyStatus(response.status);
      logFailure(endpoint, kind, response.status, startedAt);
      if (kind === 'rate_limited' && attempt === 0) {
        await waitForRateLimitRetry();
        continue;
      }
      throw new OpenAlexError(endpoint, kind, response.status);
    } catch (error) {
      if (error instanceof OpenAlexError) throw error;
      const kind = error instanceof DOMException && error.name === 'AbortError' ? 'timeout' : 'network';
      logFailure(endpoint, kind, null, startedAt);
      throw new OpenAlexError(endpoint, kind, null);
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new OpenAlexError(endpoint, 'rate_limited', 429);
}

export function debugEnabled(value: string | null): boolean {
  return value === '1' && process.env.NODE_ENV !== 'production';
}
