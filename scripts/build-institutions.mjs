import { mkdir, writeFile } from 'node:fs/promises';

const CONFIG = {
  worksCountThreshold: 1000,
  perPage: 200,
  outputPath: 'data/openalex-institutions.json',
};

const endpoint = new URL('https://api.openalex.org/institutions');
endpoint.searchParams.set('filter', `country_code:us,type:education,works_count:>${CONFIG.worksCountThreshold}`);
endpoint.searchParams.set('select', 'id,display_name,geo,works_count');
endpoint.searchParams.set('per-page', String(CONFIG.perPage));
endpoint.searchParams.set('cursor', '*');
if (process.env.OPENALEX_API_KEY) endpoint.searchParams.set('api_key', process.env.OPENALEX_API_KEY);

const institutions = [];
let cursor = '*';

while (cursor) {
  endpoint.searchParams.set('cursor', cursor);
  const response = await fetch(endpoint, { cache: 'no-store' });
  if (!response.ok) throw new Error(`OpenAlex institutions request failed (${response.status})`);

  const payload = await response.json();
  for (const institution of payload.results ?? []) {
    const latitude = institution.geo?.latitude;
    const longitude = institution.geo?.longitude;
    if (!institution.id || !institution.display_name || latitude === undefined || longitude === undefined) continue;

    institutions.push({
      id: institution.id.split('/').pop(),
      name: institution.display_name,
      lat: latitude,
      lng: longitude,
      works_count: institution.works_count ?? 0,
    });
  }

  cursor = payload.meta?.next_cursor ?? null;
}

institutions.sort((first, second) => second.works_count - first.works_count);
await mkdir('data', { recursive: true });
await writeFile(CONFIG.outputPath, `${JSON.stringify(institutions)}\n`, 'utf8');
console.log(`Wrote ${institutions.length} institutions to ${CONFIG.outputPath}`);
