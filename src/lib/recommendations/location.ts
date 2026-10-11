import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { encodeGeohash } from './geohash';

export type ResolvedLocation = {
  latitude: number;
  longitude: number;
  geohash: string;
  label: string;
  source: 'zip' | 'city' | 'place';
};

type ZipRecord = { latitude: number; longitude: number };

let zipRecordsPromise: Promise<Map<string, ZipRecord>> | null = null;

const zipStateRanges: Array<[number, number, string]> = [
  [100, 199, 'NY'], [200, 205, 'DC'], [206, 219, 'MD'], [220, 246, 'VA'],
  [247, 268, 'WV'], [270, 289, 'NC'], [290, 299, 'SC'], [300, 319, 'GA'],
  [320, 349, 'FL'], [350, 369, 'AL'], [370, 385, 'TN'], [386, 397, 'MS'],
  [398, 499, 'KY'], [500, 528, 'IA'], [530, 549, 'WI'], [550, 567, 'MN'],
  [570, 577, 'SD'], [580, 588, 'ND'], [590, 599, 'MT'], [600, 629, 'IL'],
  [630, 658, 'MO'], [660, 679, 'KS'], [680, 693, 'NE'], [700, 714, 'LA'],
  [716, 729, 'AR'], [730, 749, 'OK'], [750, 799, 'TX'], [800, 816, 'CO'],
  [820, 831, 'WY'], [832, 838, 'ID'], [840, 847, 'UT'], [850, 865, 'AZ'],
  [870, 884, 'NM'], [885, 898, 'NV'], [900, 961, 'CA'], [970, 979, 'OR'],
  [980, 994, 'WA'], [995, 999, 'AK'],
];

function stateForZip(zip: string): string {
  const prefix = Number(zip.slice(0, 3));
  return zipStateRanges.find(([start, end]) => prefix >= start && prefix <= end)?.[2] ?? 'US';
}

async function loadZipRecords(): Promise<Map<string, ZipRecord>> {
  if (!zipRecordsPromise) {
    zipRecordsPromise = readFile(path.join(process.cwd(), 'public', '2026_Gaz_zcta_national.txt'), 'utf8')
      .then((contents) => {
        const records = new Map<string, ZipRecord>();
        const lines = contents.split('\n').slice(1);
        for (const line of lines) {
          const [zip, , , , , , latitude, longitude] = line.trim().split('|');
          if (zip && latitude && longitude) {
            records.set(zip, { latitude: Number(latitude), longitude: Number(longitude) });
          }
        }
        return records;
      });
  }
  return zipRecordsPromise;
}

export function isZipCode(value: string): boolean {
  return /^\d{5}(-\d{4})?$/.test(value.trim());
}

export async function resolveZip(value: string): Promise<ResolvedLocation | null> {
  const normalized = value.trim().slice(0, 5);
  const record = (await loadZipRecords()).get(normalized);
  if (!record) return null;

  return {
    ...record,
    geohash: encodeGeohash(record.latitude, record.longitude, 5),
    label: `${normalized}, ${stateForZip(normalized)}`,
    source: 'zip',
  };
}
