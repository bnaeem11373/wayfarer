/**
 * Cuts the map data into small vector tiles, so a phone only downloads the part it is showing.
 *   node make-tiles.mjs WORLD_DIR OUT_DIR
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import GeoJSONVT from 'geojson-vt';
import vtpbf from 'vt-pbf';

const [, , src, out] = process.argv;
const MAX = 6;
const load = (name) => JSON.parse(fs.readFileSync(path.join(src, `${name}.json`), 'utf8'));
const pick = (d, keep) => ({ type: 'FeatureCollection', features: d.features.filter(keep) });
const cut = (data, opts = {}) => new GeoJSONVT(data, { maxZoom: MAX, indexMaxZoom: 0, indexMaxPoints: 0, tolerance: 3, extent: 4096, buffer: 64, ...opts });

const regions = load('regions'), lakes = load('lakes'), cities = load('cities');
const byZoom = (d, test, opts) => Array.from({ length: MAX + 1 }, (_, z) => cut(pick(d, (f) => test(f.properties, z)), opts));
// From afar, detail finer than a pixel only slows the phone down, so it is left out there.
const DETAIL = [14, 12, 9, 6, 4, 3, 2];
const byDetail = (d, opts) => DETAIL.map((tolerance) => cut(d, { tolerance, ...opts }));
// Specks and very short coastlines are left out until they would be a pixel or two wide.
const span = (f) => {
  let w = 999, s = 999, e = -999, n = -999;
  const walk = (c) => { if (typeof c[0] === 'number') { w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]); } else c.forEach(walk); };
  walk(f.geometry.coordinates);
  return Math.max(e - w, n - s);
};
const coast = load('borders');
for (const f of coast.features) f.span = span(f);
const layers = {
  land: byDetail(load('land')),
  states: byDetail(load('states')),
  borders: DETAIL.map((tolerance, z) => cut(pick(coast, (f) => f.properties.kind === 'border' || f.span > (360 / 512 / 2 ** z) * 2.5), { tolerance })),
  lakes: byZoom(lakes, (p, z) => p.rank <= [0, 0, 0, 1, 2, 4, 9][z]),
  regions: byZoom(regions, (p, z) => (p.us ? z >= 2 : z >= 3)),
  // Every city is in the last set of tiles. Earlier ones hold only those that can show at that zoom.
  cities: byZoom(cities, (p, z) => z >= 3 && (z === MAX || p.z <= z + 1), { buffer: 128 }),
};

const have = [], stamp = createHash('sha256');
let count = 0, bytes = 0, zipped = 0;
const biggest = [];
for (let z = 0; z <= MAX; z++)
  for (let x = 0; x < 2 ** z; x++) {
    for (let y = 0; y < 2 ** z; y++) {
      const found = {};
      for (const [name, l] of Object.entries(layers)) {
        const t = l[z].getTile(z, x, y);
        if (t?.features.length) found[name] = t;
      }
      const any = Object.keys(found).length > 0;
      have.push(any ? 1 : 0);
      if (!any) continue;
      const dir = path.join(out, String(z), String(x));
      fs.mkdirSync(dir, { recursive: true });
      const data = vtpbf.fromGeojsonVt(found, { version: 2 });
      fs.writeFileSync(path.join(dir, `${y}.pbf`), data);
      stamp.update(data);
      count++; bytes += data.length;
      const gz = gzipSync(data).length; zipped += gz;
      biggest.push([gz, `${z}/${x}/${y}`]);
    }
  }
// One bit per tile, in z, x, y order: the map never asks for an empty piece of ocean.
const bits = Buffer.alloc(Math.ceil(have.length / 8));
have.forEach((v, i) => { if (v) bits[i >> 3] |= 1 << (i & 7); });
const world = load('world');
// The search box needs the states before the map itself has loaded.
fs.writeFileSync(path.join(import.meta.dirname, 'src/states.json'), JSON.stringify(world.states));
delete world.states;
fs.cpSync(path.join(src, 'search'), path.join(out, '../search'), { recursive: true });
// Phones keep tiles for a while. New data gets a new address, so old and new never mix.
world.version = stamp.digest('hex').slice(0, 6);
world.tiles = bits.toString('base64');
fs.writeFileSync(path.join(import.meta.dirname, 'src/world.json'), JSON.stringify(world));
console.log(count, 'tiles', Math.round(bytes / 1e6), 'MB,', Math.round(zipped / 1e6), 'MB zipped; largest KB', biggest.sort((a, b) => b[0] - a[0]).slice(0, 5).map(([s, n]) => `${n}:${s >> 10}`).join(' '));
console.log('z0-2 zipped KB', biggest.filter(([, n]) => +n[0] < 3).map(([s, n]) => `${n}:${s >> 10}`).join(' '), '| world.json KB', JSON.stringify(world).length >> 10);
