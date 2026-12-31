import 'server-only';
import { unstable_cache } from 'next/cache';
import { fromNih, fromNsf, relevance, type Grant, type NihProject, type NsfAward } from './map';
import type { ProjectSource } from './types';

const VERSION = 'projects-v3'; // part of the cache key: bump when mapping or filtering changes
const TIMEOUT_MS = 12_000;
const NSF_PAGE = 25; // the most NSF returns at once
const NSF_MAX_PAGES = 20; // up to 500 grants per state
const NIH_LIMIT = 500; // the most NIH returns at once
const NIH_MAX_PAGES = 4;
export const NSF_URL = 'https://api.nsf.gov/services/v1/awards';
const NIH_URL = 'https://api.reporter.nih.gov/v2/projects/search';
const NSF_FIELDS = 'id,title,abstractText,pdPIName,coPDPI,awardeeName,awardeeCity,awardeeStateCode,awardeeZipCode,startDate,expDate';
const NIH_FIELDS = ['ApplId', 'CoreProjectNum', 'ProjectTitle', 'AbstractText', 'Organization', 'PrincipalInvestigators', 'GeoLatLon', 'ProjectStartDate', 'ProjectEndDate', 'ProjectDetailUrl'];

// What the list needs from a grant. The abstract is left out so a whole state fits in the cache.
export type ListedGrant = Omit<Grant, 'abstract' | 'people' | 'url' | 'startDate' | 'core'> & { lead: string; relevance: number };

// One request to a grant database. Failures are logged without the address or query.
export async function request<T>(source: ProjectSource, url: string, init?: RequestInit): Promise<T> {
  try {
    const response = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`status ${response.status}`);
    return await response.json() as T;
  } catch (error) {
    console.error(`grants_fail source=${source} reason=${error instanceof Error ? error.name : 'unknown'}`);
    throw new Error(`${source} unavailable`);
  }
}

type NsfReply = { response?: { award?: NsfAward[]; metadata?: { totalCount?: number } } };

// Fetches NSF grants still running in one state whose text has the area
async function fetchNsf(area: string, state: string): Promise<Grant[]> {
  const now = new Date();
  const today = `${String(now.getUTCMonth() + 1).padStart(2, '0')}/${String(now.getUTCDate()).padStart(2, '0')}/${now.getUTCFullYear()}`;
  const page = async (n: number) => {
    const params = new URLSearchParams({ keyword: `"${area}"`, awardeeStateCode: state, expDateStart: today, rpp: String(NSF_PAGE), offset: String(n * NSF_PAGE), printFields: NSF_FIELDS });
    const reply = await request<NsfReply>('NSF', `${NSF_URL}.json?${params}`);
    if (!reply.response?.award) throw new Error('NSF unavailable'); // errors arrive as a 200 with a notice instead
    return reply.response;
  };
  const first = await page(0);
  const pages = Math.min(NSF_MAX_PAGES, Math.ceil((first.metadata?.totalCount ?? 0) / NSF_PAGE));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => page(i + 1)));
  return [first, ...rest].flatMap((reply) => reply.award ?? []).flatMap((award) => fromNsf(award) ?? []);
}

const searchNih = (criteria: object, limit: number, offset = 0) => request<{ meta?: { total?: number }; results?: NihProject[] }>('NIH', NIH_URL, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ criteria, include_fields: NIH_FIELDS, limit, offset }),
});

// Fetches NIH projects still running in one state whose title or summary have the area
async function fetchNih(area: string, state: string): Promise<Grant[]> {
  const criteria = { advanced_text_search: { operator: 'and', search_field: 'projecttitle,abstracttext', search_text: `"${area}"` }, org_states: [state], include_active_projects: true };
  const first = await searchNih(criteria, NIH_LIMIT);
  // A broad area in a big state has more than one page; without the rest, close projects would be missed.
  const pages = Math.min(NIH_MAX_PAGES, Math.ceil((first.meta?.total ?? 0) / NIH_LIMIT));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => searchNih(criteria, NIH_LIMIT, (i + 1) * NIH_LIMIT)));
  return [first, ...rest].flatMap((reply) => reply.results ?? []).flatMap((project) => fromNih(project) ?? []);
}

// One state's grants for one area, cached for a day. Only the area and a state are sent out, never a location.
export function grantsInState(source: ProjectSource, area: string, state: string): Promise<ListedGrant[]> {
  return unstable_cache(async () => {
    const grants = await (source === 'NSF' ? fetchNsf : fetchNih)(area, state);
    return grants.map((grant): ListedGrant => ({
      id: grant.id, source: grant.source, title: grant.title, institution: grant.institution, city: grant.city, state: grant.state, zip: grant.zip,
      latitude: grant.latitude, longitude: grant.longitude, endDate: grant.endDate, lead: grant.people[0].name, relevance: relevance(grant, area),
    }));
  }, [VERSION, source, area, state], { revalidate: 86400 })();
}

// Fetches one grant in full for its project page (cached for a day); null when there is no such grant
export function grantById(id: string): Promise<Grant | null> {
  return unstable_cache(async () => {
    const [source, number] = id.split('-');
    if (source === 'nsf') {
      const reply = await request<NsfReply>('NSF', `${NSF_URL}/${number}.json?printFields=${NSF_FIELDS}`);
      if (!reply.response?.award) throw new Error('NSF unavailable'); // a notice must not be cached as "not found"
      const award = reply.response.award[0];
      return award ? fromNsf(award) : null;
    }
    const reply = await searchNih({ appl_ids: [Number(number)] }, 1);
    return reply.results?.[0] ? fromNih(reply.results[0]) : null;
  }, [VERSION, 'grant', id], { revalidate: 86400 })();
}
