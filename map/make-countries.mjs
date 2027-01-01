/**
 * Packs the country shapes of the app into src/countries.json.
 *   node make-countries.mjs shapes.json
 * shapes.json: { own: [{ key, c: polygons }], other: [...] }, taken from the app as it was before the old map library left.
 * `other` is land that is drawn but that nobody can mark as visited.
 */
import fs from 'node:fs';
import path from 'node:path';

const far = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], k = dx || dy ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy);
};
/** Leaves out points that nobody can see: less than `t` degrees away from the line. */
function thin(line, t) {
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const todo = [[0, line.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop();
    let at = -1, most = t;
    for (let i = a + 1; i < b; i++) { const d = far(line[i], line[a], line[b]); if (d > most) { most = d; at = i; } }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return line.filter((_, i) => keep[i]);
}
/** One number as printable letters, five bits at a time. */
const letters = (n) => {
  let v = n < 0 ? ~(n << 1) : n << 1, out = '';
  while (v >= 32) { out += String.fromCharCode((32 | (v & 31)) + 63); v >>>= 5; }
  return out + String.fromCharCode(v + 63);
};
function pack({ key, c }) {
  const all = c.flat(2), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const off = Math.min(0.03, size / 500), unit = size > 3 ? 100 : 1000;
  const polygons = c.map((rings) => rings.map((ring) => {
    let small = thin(ring, off);
    if (small.length < 4) small = ring;
    let x = 0, y = 0;
    return small.map((p) => { const a = Math.round(p[0] * unit), b = Math.round(p[1] * unit), s = letters(a - x) + letters(b - y); x = a; y = b; return s; }).join('');
  }));
  return [key, unit, polygons];
}
const { own, other } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const file = path.join(import.meta.dirname, 'src/countries.json');
fs.writeFileSync(file, JSON.stringify({ own: own.map(pack), other: other.map(pack) }));
console.log(Math.round(fs.statSync(file).size / 1024), 'KB');
