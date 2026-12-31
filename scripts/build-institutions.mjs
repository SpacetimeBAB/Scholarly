// Builds data/openalex-institutions.json: every university in the world with more than 1,000 works,
// from OpenAlex's free public snapshot (no API key, about 200 MB to read), pinned at their campuses.
import { mkdir, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';
import { loadCampusLocator } from './campus-locations.mjs';

const CONFIG = {
  worksCountThreshold: 1000,
  snapshot: 'https://openalex.s3.amazonaws.com/',
  manifest: 'data/jsonl/institutions/manifest.json',
  outputPath: 'data/openalex-institutions.json',
};

async function request(path) {
  const response = await fetch(new URL(path, CONFIG.snapshot));
  if (!response.ok) throw new Error(`OpenAlex snapshot request failed (${response.status}) for ${path}`);
  return response;
}

// Reads the list of snapshot files, oldest first so a newer record replaces an older one
const manifest = await (await request(CONFIG.manifest)).json();
const files = (manifest.files ?? manifest.entries).map((entry) => new URL(entry.url.replace('s3://openalex/', ''), CONFIG.snapshot).pathname.slice(1)).sort();

const latest = new Map();
for (const file of files) {
  const lines = createInterface({ input: Readable.fromWeb((await request(file)).body).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line) continue;
    const institution = JSON.parse(line);
    const latitude = institution.geo?.latitude;
    const longitude = institution.geo?.longitude;
    const keep = institution.type === 'education' && institution.works_count > CONFIG.worksCountThreshold
      && institution.display_name && typeof latitude === 'number' && typeof longitude === 'number';
    const id = institution.id.split('/').pop();
    if (!keep) { latest.delete(id); continue; }
    latest.set(id, { id, name: institution.display_name, lat: latitude, lng: longitude, works_count: institution.works_count, ror: institution.ror, country: institution.country_code });
  }
}

// Moves each university from its city's center to its campus
const locate = await loadCampusLocator();
let moved = 0;
const institutions = [...latest.values()].sort((first, second) => second.works_count - first.works_count).map((institution) => {
  const campus = locate(institution);
  if (campus) moved += 1;
  const { id, name, lat, lng, works_count } = institution;
  return { id, name, lat: campus ? Number(campus.lat.toFixed(5)) : lat, lng: campus ? Number(campus.lng.toFixed(5)) : lng, works_count };
});
if (institutions.length < 5000) throw new Error(`Only ${institutions.length} institutions found; keeping the old file.`);
if (moved < institutions.length / 2) throw new Error(`Only ${moved} campus locations found; keeping the old file.`);
await mkdir('data', { recursive: true });
await writeFile(CONFIG.outputPath, `${JSON.stringify(institutions)}\n`, 'utf8');
console.log(`Wrote ${institutions.length} institutions (${moved} pinned at their campus) to ${CONFIG.outputPath}`);
