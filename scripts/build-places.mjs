import { execFile } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const year = '2026';
const sourceUrl = `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/${year}_Gazetteer/${year}_Gaz_place_national.zip`;
const outputPath = path.join(process.cwd(), 'data', 'places.json');
const suffixPattern = /\s+(?:city|town|village|borough|CDP|municipality|plantation|community|charter township)$/i;

const tempDirectory = path.join(os.tmpdir(), `scholarly-places-${Date.now()}`);
await mkdir(tempDirectory, { recursive: true });
const archivePath = path.join(tempDirectory, 'places.zip');
try {
  await execFileAsync('curl', ['--fail', '--location', '--silent', '--show-error', '--max-time', '120', sourceUrl, '--output', archivePath]);
  const { stdout } = await execFileAsync('unzip', ['-p', archivePath], { maxBuffer: 100 * 1024 * 1024 });
  const [, ...lines] = stdout.trim().split('\n');
  const places = lines.map((line) => {
    const [state, id, , , rawName, , , landArea, , , , latitude, longitude] = line.split('|');
    return {
      id,
      name: rawName.replace(suffixPattern, '').trim(),
      state,
      latitude: Number(latitude),
      longitude: Number(longitude),
      landArea: Number(landArea),
    };
  }).filter((place) => place.id && place.name && Number.isFinite(place.latitude) && Number.isFinite(place.longitude));
  await writeFile(outputPath, `${JSON.stringify(places)}\n`);
  console.log(`Wrote ${places.length} places to ${path.relative(process.cwd(), outputPath)}`);
} finally {
  await rm(tempDirectory, { recursive: true, force: true });
}
