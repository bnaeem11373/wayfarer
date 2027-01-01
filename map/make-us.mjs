/**
 * Draws the 50 states once, as picture paths, into src/us-shapes.json.
 *   node make-us.mjs states.json     states.json: the state shapes the app used before, already laid out with Alaska and Hawaii below
 */
import fs from 'node:fs';
import path from 'node:path';

const { features } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const states = features.filter((f) => /^us-[a-z]{2}$/.test(f.properties['hc-key'] ?? '') && f.properties['hc-key'] !== 'us-dc');
const polygons = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const all = states.flatMap((f) => polygons(f.geometry).flat(2)), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
const left = Math.min(...xs), top = Math.max(...ys), scale = 1000 / (Math.max(...xs) - left);
const n = (v) => String(Math.round(v * 10) / 10);
const paths = Object.fromEntries(states.map((f) => [f.properties['hc-key'].slice(3), polygons(f.geometry).flat().map((r) => `M${r.map(([x, y]) => `${n((x - left) * scale)} ${n((top - y) * scale)}`).join('L')}Z`).join('')]));
const file = path.join(import.meta.dirname, 'src/us-shapes.json');
fs.writeFileSync(file, JSON.stringify({ width: 1000, height: Math.ceil((top - Math.min(...ys)) * scale), paths }));
console.log(Object.keys(paths).length, 'states', Math.round(fs.statSync(file).size / 1024), 'KB');
