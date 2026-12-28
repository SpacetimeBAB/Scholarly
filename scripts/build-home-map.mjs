// Builds src/features/home/story/coast.ts: the South Florida coastline drawn in Home's map demo.
// Source: OpenStreetMap land shapes (npm @geo-maps/earth-lands-10m). Download and unpack it, then:
//   node scripts/build-home-map.mjs path/to/package/map.geo.json
import { readFile, writeFile } from 'node:fs/promises';

// The window shown, sized so that 10:7 is true to scale at this latitude
const BOX = { west: -80.98, east: -79.47, south: 25.55, north: 26.5 };
const WIDTH = 1000;
const HEIGHT = 700;
const TOLERANCE = 0.3; // map units (about 45 m): how much a point may stray before it is kept

const input = process.argv[2];
if (!input) throw new Error('Give the path to map.geo.json');
const geo = JSON.parse(await readFile(input, 'utf8'));
const shapes = geo.type === 'FeatureCollection' ? geo.features.map((f) => f.geometry) : geo.geometries ?? [geo];
const polygons = shapes.flatMap((g) => (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]));

// Cuts a ring to one side of the window (Sutherland-Hodgman)
function cut(ring, axis, limit, keepAbove) {
  const inside = (p) => (keepAbove ? p[axis] >= limit : p[axis] <= limit);
  const out = [];
  ring.forEach((b, i) => {
    const a = ring[(i + ring.length - 1) % ring.length];
    if (inside(a) !== inside(b)) {
      const t = (limit - a[axis]) / (b[axis] - a[axis]);
      out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
    if (inside(b)) out.push(b);
  });
  return out;
}

// Drops points that change the line by less than the tolerance (Douglas-Peucker)
function simplify(points) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const p = points[i];
    const d = length ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / length : Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (d > far) { far = d; at = i; }
  }
  return far > TOLERANCE ? [...simplify(points.slice(0, at + 1)).slice(0, -1), ...simplify(points.slice(at))] : [a, b];
}

const project = ([lng, lat]) => [((lng - BOX.west) / (BOX.east - BOX.west)) * WIDTH, ((BOX.north - lat) / (BOX.north - BOX.south)) * HEIGHT];
const paths = [];
for (const polygon of polygons) {
  for (const raw of polygon.slice(0, 1)) { // outlines only: small inland lakes read as smudges at this size
    let ring = cut(cut(cut(cut(raw, 0, BOX.west, true), 0, BOX.east, false), 1, BOX.south, true), 1, BOX.north, false);
    if (ring.length < 3) continue;
    ring = simplify(ring.map(project));
    const xs = ring.map((p) => p[0]);
    const ys = ring.map((p) => p[1]);
    if (ring.length < 3 || (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) < 2) continue; // specks
    paths.push(`M${ring.map((p) => p.map((n) => Math.round(n * 10) / 10).join(' ')).join('L')}Z`);
  }
}

await writeFile('src/features/home/story/coast.ts', `// Made by scripts/build-home-map.mjs. Coastline © OpenStreetMap contributors (ODbL).
export const MAP = ${JSON.stringify({ ...BOX, width: WIDTH, height: HEIGHT })};
export const LAND = '${paths.join('')}';
`);
console.log(`${paths.length} shapes, ${paths.join('').length} characters`);
