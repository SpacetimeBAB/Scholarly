// Builds data/world-places.json (cities outside the US) and data/us-place-populations.json (used to rank US
// and foreign cities with the same name). Source: GeoNames (CC BY 4.0), cities over 5,000 people,
// taken from the pinned `geonamescache` package on PyPI. Run after build-places.mjs.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const CONFIG = {
  packageInfo: 'https://pypi.org/pypi/geonamescache/3.0.2/json',
  censusCovers: new Set(['US', 'PR']), // these come from the Census file instead
};

const directory = await mkdtemp(path.join(os.tmpdir(), 'scholarly-geonames-'));
try {
  const info = await (await fetch(CONFIG.packageInfo)).json();
  const wheel = info.urls.find((file) => file.filename.endsWith('.whl'));
  if (!wheel) throw new Error('GeoNames package not found.');
  const archive = path.join(directory, 'geonames.zip');
  await writeFile(archive, Buffer.from(await (await fetch(wheel.url)).arrayBuffer()));
  const read = async (name) => JSON.parse((await run('unzip', ['-p', archive, `geonamescache/data/${name}`], { maxBuffer: 100 * 1024 * 1024 })).stdout);
  const cities = Object.values(await read('cities5000.json'));
  const countries = await read('countries.json');

  // [id, name, country code, latitude, longitude, population]
  const places = cities
    .filter((city) => !CONFIG.censusCovers.has(city.countrycode) && countries[city.countrycode])
    .map((city) => [`g${city.geonameid}`, city.name, city.countrycode, city.latitude, city.longitude, city.population])
    .sort((first, second) => second[5] - first[5]);
  const names = Object.fromEntries([...new Set(places.map((place) => place[2]))].sort().map((code) => [code, countries[code].name]));

  // US Census places carry no population, so match them to GeoNames by name and state
  const census = JSON.parse(await readFile('data/places.json', 'utf8'));
  const populations = new Map();
  for (const city of cities) {
    if (city.countrycode !== 'US') continue;
    const key = `${city.name.toLowerCase().replace(/ city$/, '')}|${city.admin1code}`;
    populations.set(key, Math.max(populations.get(key) ?? 0, city.population));
  }
  const usPopulations = {};
  for (const place of census) {
    const population = populations.get(`${place.name.toLowerCase().replace(/ city$/, '')}|${place.state}`);
    if (population) usPopulations[place.id] = population;
  }

  await writeFile('data/world-places.json', `${JSON.stringify({ countries: names, places })}\n`);
  await writeFile('data/us-place-populations.json', `${JSON.stringify(usPopulations)}\n`);
  console.log(`Wrote ${places.length} places in ${Object.keys(names).length} countries; ${Object.keys(usPopulations).length} US populations`);
} finally {
  await rm(directory, { recursive: true, force: true });
}
