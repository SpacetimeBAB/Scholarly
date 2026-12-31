export const OPENALEX_API = 'https://api.openalex.org';

export const OPENALEX_TIMEOUTS = {
  works: 25_000,
  authors: 12_000,
  topics: 8_000,
  'work-detail': 10_000,
  semantic: 15_000,
  autocomplete: 4_000,
} as const;

export type OpenAlexEndpoint = keyof typeof OPENALEX_TIMEOUTS;
export type OpenAlexFailureKind = 'timeout' | 'rate_limited' | 'unauthorized' | 'upstream_5xx' | 'network' | 'bad_response';

export class OpenAlexError extends Error {
  readonly kind: OpenAlexFailureKind;
  readonly status: number | null;
  readonly endpoint: OpenAlexEndpoint;
  /** Seconds OpenAlex asked us to wait, when it said. */
  readonly retryAfter: number | null;
  /** The day's allowance is spent, as opposed to a short busy spell. */
  readonly outOfBudget: boolean;

  constructor(endpoint: OpenAlexEndpoint, kind: OpenAlexFailureKind, status: number | null, retryAfter: number | null = null, outOfBudget = false) {
    super(`OpenAlex ${kind} failure`);
    this.name = 'OpenAlexError';
    this.endpoint = endpoint;
    this.kind = kind;
    this.status = status;
    this.retryAfter = retryAfter;
    this.outOfBudget = outOfBudget;
  }
}

// What the student is told when the day's OpenAlex budget (free and prepaid) is gone
export const OUT_OF_BUDGET_MESSAGE = 'Today’s research searches are used up. They reset at midnight UTC.';

// What the student is told when a research search fails, so an outage, a busy service and a broken search read differently
export function openAlexFailureResponse(kind: OpenAlexFailureKind | null, outOfBudget = false): { error: string; status: number } {
  if (outOfBudget) return { error: OUT_OF_BUDGET_MESSAGE, status: 503 };
  if (kind === 'rate_limited') return { error: 'Research data is busy right now. Wait a minute, then try again.', status: 503 };
  if (kind === 'timeout') return { error: 'The research search took too long. Try again, or try a shorter distance.', status: 504 };
  if (kind === 'bad_response') return { error: 'This search could not run. Try a different research area.', status: 502 };
  return { error: 'Research data is temporarily unavailable.', status: 502 };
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
  detail?: string,
): string {
  const safeDetail = detail
    ?.replace(/[\r\n]+/g, ' ')
    .replace(/https?:\/\/\S+/gi, '[redacted-url]')
    .replace(/api_key/gi, '[redacted]')
    .replace(process.env.OPENALEX_API_KEY ? new RegExp(process.env.OPENALEX_API_KEY.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g') : /(?!)/, '[redacted]')
    .slice(0, 160);
  return `openalex_fail endpoint=${endpoint} kind=${kind} status=${status ?? 'none'} ms=${Math.max(0, Math.round(durationMs))}${kind === 'bad_response' && safeDetail ? ` detail=${safeDetail}` : ''}`;
}

function classifyStatus(status: number): OpenAlexFailureKind {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 429) return 'rate_limited';
  if (status >= 500 && status <= 599) return 'upstream_5xx';
  return 'bad_response';
}

function logFailure(endpoint: OpenAlexEndpoint, kind: OpenAlexFailureKind, status: number | null, startedAt: number, detail?: string) {
  console.error(formatOpenAlexFailureLog(endpoint, kind, status, performance.now() - startedAt, detail));
}

// Reads how long to wait, and whether the day's allowance is gone, from a "too many requests" reply
function rateLimitDetails(response: Response): [number | null, boolean] {
  if (response.status !== 429) return [null, false];
  const retryAfter = Number(response.headers.get('retry-after')) || null;
  const remaining = response.headers.get('x-ratelimit-remaining-usd');
  // Prepaid credit keeps calls going after the free allowance, so both have to be gone
  const prepaid = Number(response.headers.get('x-ratelimit-prepaid-remaining-usd') ?? 0);
  return [retryAfter, (remaining !== null && Number(remaining) < 0.001 && prepaid < 0.001) || (retryAfter !== null && retryAfter > 600)];
}

async function waitForRateLimitRetry() {
  await new Promise((resolve) => setTimeout(resolve, 350 + Math.random() * 100));
}

// Sends one request to OpenAlex and returns its answer, already read
export async function fetchOpenAlex<T = unknown>(
  endpoint: OpenAlexEndpoint,
  path: string,
  params: Record<string, string>,
  init: RequestInit & { next?: { revalidate: number } } = {},
): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const startedAt = performance.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), OPENALEX_TIMEOUTS[endpoint]);
    try {
      const response = await fetch(openAlexUrl(path, params), { ...init, signal: controller.signal });
      if (response.ok) {
        try {
          return await response.json() as T;
        } catch {
          logFailure(endpoint, 'bad_response', response.status, startedAt);
          throw new OpenAlexError(endpoint, 'bad_response', response.status);
        }
      }
      const kind = classifyStatus(response.status);
      let detail: string | undefined;
      if (kind === 'bad_response') {
        try {
          const payload = await response.json() as { message?: unknown };
          if (typeof payload.message === 'string') detail = payload.message;
        } catch {
          detail = undefined;
        }
      }
      logFailure(endpoint, kind, response.status, startedAt, detail);
      // Search by meaning is not retried at once: OpenAlex asks for a wait of half a minute or more.
      if (kind === 'rate_limited' && attempt === 0 && endpoint !== 'semantic') {
        await waitForRateLimitRetry();
        continue;
      }
      throw new OpenAlexError(endpoint, kind, response.status, ...rateLimitDetails(response));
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
