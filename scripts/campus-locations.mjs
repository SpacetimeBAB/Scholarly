// Finds each university's real campus location. OpenAlex only gives the city's center,
// so US campuses come from the federal IPEDS directory and everything else from Wikidata.
import { inflateRawSync } from 'node:zlib';

const CONFIG = {
  ipeds: 'https://nces.ed.gov/ipeds/datacenter/data/HD2024.zip',
  wikidata: 'https://query.wikidata.org/sparql',
  // A "campus" farther than this from OpenAlex's city is treated as a wrong match
  maxMoveKm: 80,
};

// Universities whose Wikidata point was checked against OpenStreetMap and is the wrong place or a side campus.
// They keep OpenAlex's point. Keyed by OpenAlex ID.
const KEEP_CITY_POINT = new Set([
  'I10824318', // Universidade Federal de Ouro Preto
  'I75059550', // Zhejiang Gongshang University
  'I190242452', // Guangdong Pharmaceutical University
  'I4210111188', // Universidade Paulista
  'I4210149885', // Taishan Medical University
  'I3130074995', // Technical University of Applied Sciences Würzburg-Schweinfurt
  'I132286405', // Kadir Has University
  'I35357665', // China University of Technology
  'I172780181', // University of the Punjab
  'I14245010', // University of Kragujevac
]);

// Every Wikidata item with a ROR ID: its coordinates, IPEDS ID and headquarters coordinates
const QUERY = `SELECT ?ror ?coord ?ipeds ?hq WHERE { ?item wdt:P6782 ?ror.
  OPTIONAL { ?item wdt:P625 ?coord } OPTIONAL { ?item wdt:P1771 ?ipeds } OPTIONAL { ?item p:P159/pq:P625 ?hq } }`;

async function download(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { 'User-Agent': 'ScholarlyDataBuild/1.0', ...options.headers } });
  if (!response.ok) throw new Error(`Download failed (${response.status}) for ${url}`);
  return response;
}

// Opens the first file inside a zip
function unzip(zip) {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const entry = zip.readUInt32LE(end + 16);
  const size = zip.readUInt32LE(entry + 20);
  const local = zip.readUInt32LE(entry + 42);
  const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
  const data = zip.subarray(start, start + size);
  return (zip.readUInt16LE(entry + 10) === 0 ? data : inflateRawSync(data)).toString('utf8');
}

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') { field += '"'; i += 1; }
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ',') { row.push(field); field = ''; }
    else if (char === '\n') { rows.push([...row, field]); row = []; field = ''; }
    else if (char !== '\r') field += char;
  }
  const header = rows.shift();
  return rows.map((values) => Object.fromEntries(header.map((key, i) => [key.replace(/^\uFEFF/, ''), values[i]])));
}

const nameKey = (name) => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ')
  .replace(/\b(the|main campus|campus|at)\b/g, ' ').replace(/\s+/g, ' ').trim();

function kilometers(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Reads IPEDS, indexed by its ID and by every name a school goes by
async function loadIpeds() {
  const rows = parseCsv(unzip(Buffer.from(await (await download(CONFIG.ipeds)).arrayBuffer())));
  const byId = new Map(), byName = new Map();
  for (const row of rows) {
    const school = { lat: Number(row.LATITUDE), lng: Number(row.LONGITUD) };
    byId.set(row.UNITID, school);
    for (const name of new Set([row.INSTNM, ...row.IALIAS.split('|')].map(nameKey))) {
      if (name) byName.set(name, [...(byName.get(name) ?? []), school]);
    }
  }
  return { byId, byName };
}

// Reads Wikidata, indexed by ROR ID (the identifier OpenAlex shares with it)
async function loadWikidata() {
  const response = await download(CONFIG.wikidata, {
    method: 'POST',
    headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ query: QUERY }).toString(),
  });
  const byRor = new Map();
  const point = (value) => {
    const match = value?.match(/^Point\(([-\d.]+) ([-\d.]+)\)/);
    return match ? { lat: Number(match[2]), lng: Number(match[1]) } : null;
  };
  for (const binding of (await response.json()).results.bindings) {
    const item = byRor.get(binding.ror.value) ?? { campus: [], headquarters: [], ipeds: new Set() };
    const campus = point(binding.coord?.value), headquarters = point(binding.hq?.value);
    if (campus) item.campus.push(campus);
    if (headquarters) item.headquarters.push(headquarters);
    if (binding.ipeds) item.ipeds.add(binding.ipeds.value);
    byRor.set(binding.ror.value, item);
  }
  return byRor;
}

// Returns a lookup from a university to its campus point, or null to keep OpenAlex's point
export async function loadCampusLocator() {
  const [ipeds, wikidata] = await Promise.all([loadIpeds(), loadWikidata()]);
  return function locate({ id, name, lat, lng, ror, country }) {
    if (KEEP_CITY_POINT.has(id)) return null;
    const near = (point) => Number.isFinite(point?.lat) && Number.isFinite(point?.lng) && kilometers({ lat, lng }, point) < CONFIG.maxMoveKm;
    const item = wikidata.get(ror?.split('/').pop());
    if (country === 'US') {
      const byId = [...(item?.ipeds ?? [])].map((id) => ipeds.byId.get(id)).filter(near);
      if (byId.length === 1) return byId[0];
      const byName = (ipeds.byName.get(nameKey(name)) ?? []).filter(near);
      if (byName.length === 1) return byName[0];
    }
    // Skips points that only repeat the city center; of several campuses, takes the one nearest the city
    const closest = (points) => points.filter((point) => near(point) && kilometers({ lat, lng }, point) > 0.05)
      .sort((a, b) => kilometers({ lat, lng }, a) - kilometers({ lat, lng }, b))[0];
    return closest(item?.campus ?? []) ?? closest(item?.headquarters ?? []) ?? null;
  };
}
