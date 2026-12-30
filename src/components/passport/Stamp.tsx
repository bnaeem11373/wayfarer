import { countryName } from '../../lib/store';
import Highcharts from '../../lib/highcharts-setup';
import worldHi from '@highcharts/map-collection/custom/world-highres.topo.json';
import { featureByKey } from '../games/geo';

/** Detailed shapes for stamps (falls back to the lighter map, e.g. for Palestine). */
let hiByKey: Map<string, any> | null = null;
function shapeOf(code: string) {
  if (!hiByKey) hiByKey = new Map(((Highcharts as any).geojson(worldHi) as any[]).map(f => [f?.properties?.['hc-key'], f]));
  return (code === 'ps' ? null : hiByKey.get(code)) ?? featureByKey(code);
}

/** Ink colors and border shapes; each country always gets the same combo. */
const INKS = ['#C0392B', '#1F5FAD', '#1E8449', '#7D3C98', '#B9770E', '#117A65', '#A93226', '#2E4053', '#AF601A', '#6C3483'];
type Shape = 'circle' | 'rect' | 'oval' | 'octa';
const SHAPES: Shape[] = ['circle', 'rect', 'oval', 'octa'];
function hash(s: string) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

type Ring = [number, number][];
/** Keep each ring continuous across the date line (Russia, Fiji, Kiribati...). */
const unwrap = (r: Ring): Ring => { let prev = r[0][0], off = 0; return r.map(([x, y]) => { let nx = x + off; if (nx - prev > 180) { off -= 360; nx -= 360; } else if (prev - nx > 180) { off += 360; nx += 360; } prev = nx; return [nx, y]; }); };
const ringArea = (r: Ring) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.abs(a / 2); };

/** Country outline as an SVG path that fits inside a box centered on 0,0. Cached per country. */
const cache = new Map<string, string>();
function outlinePath(code: string, box: number): string {
  const k = `${code}:${box}`;
  if (cache.has(k)) return cache.get(k)!;
  const g = shapeOf(code)?.geometry;
  const polys: Ring[][] = !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  let rings = polys.map(p => p[0]).filter(r => r && r.length > 2).map(unwrap);
  if (!rings.length) { cache.set(k, ''); return ''; }
  if (rings.every(r => ringArea(r) < 0.002)) { cache.set(k, ''); return ''; }
  // Keep the main landmass plus nearby islands, grown as a cluster so island chains stay together
  // (Indonesia, Philippines, Japan) while far-off parts (Alaska, Svalbard, French Guiana) are dropped.
  const main = rings.reduce((a, b) => (ringArea(b) > ringArea(a) ? b : a));
  const mx = main.reduce((s, p) => s + p[0], 0) / main.length, my = main.reduce((s, p) => s + p[1], 0) / main.length;
  rings = rings.map(r => { if (r === main) return r; const rx = r.reduce((s, p) => s + p[0], 0) / r.length; const sh = Math.round((mx - rx) / 360) * 360; return sh ? r.map(([x, y]) => [x + sh, y] as [number, number]) : r; });
  const lat0 = my * Math.PI / 180, kx = Math.cos(lat0);
  const pArea = (r: Ring) => ringArea(r.map(([x, y]) => [x * kx, y] as [number, number]));
  const A = pArea(main);
  let cand = rings.filter(r => r !== main && pArea(r) > A * 0.02);
  const keep: Ring[] = [main];
  for (let changed = true; changed;) {
    changed = false;
    const pts0 = keep.flat();
    const bx0 = Math.min(...pts0.map(p => p[0])), bx1 = Math.max(...pts0.map(p => p[0]));
    const by0 = Math.min(...pts0.map(p => p[1])), by1 = Math.max(...pts0.map(p => p[1]));
    const span = Math.max((bx1 - bx0) * kx, by1 - by0, 0.5);
    for (const r of [...cand]) {
      const dist = Math.min(...r.map(([x, y]) => Math.hypot(Math.max(bx0 - x, 0, x - bx1) * kx, Math.max(by0 - y, 0, y - by1))));
      if (dist < span * 0.15) { keep.push(r); cand = cand.filter(q => q !== r); changed = true; }
    }
  }
  rings = keep;
  const pts = rings.flat();
  const xs = pts.map(p => p[0] * kx), ys = pts.map(p => -p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const sc = box / Math.max(x1 - x0, y1 - y0, 1e-6);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  // Smooth curves through the points so outlines look hand-inked, not blocky
  const d = rings.map(r => {
    const step = Math.max(1, Math.floor(r.length / 220));
    const P: [number, number][] = [];
    for (let i = 0; i < r.length; i += step) P.push([(r[i][0] * kx - cx) * sc, (-r[i][1] - cy) * sc]);
    const n = P.length, mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m0 = mid(P[n - 1], P[0]);
    let s = `M${m0[0].toFixed(1)},${m0[1].toFixed(1)}`;
    for (let i = 0; i < n; i++) { const m = mid(P[i], P[(i + 1) % n]); s += `Q${P[i][0].toFixed(1)},${P[i][1].toFixed(1)} ${m[0].toFixed(1)},${m[1].toFixed(1)}`; }
    return s + 'Z';
  }).join('');
  cache.set(k, d);
  return d;
}

function border(shape: Shape) {
  switch (shape) {
    case 'circle': return <><circle r="46" /><circle r="41" strokeWidth="1" strokeDasharray="2 2.5" /></>;
    case 'rect': return <><rect x="-46" y="-40" width="92" height="80" rx="6" /><rect x="-40" y="-34" width="80" height="68" rx="3" strokeWidth="1" strokeDasharray="2 2.5" /></>;
    case 'oval': return <><ellipse rx="48" ry="44" /><ellipse rx="43" ry="39" strokeWidth="1" strokeDasharray="2 2.5" /></>;
    case 'octa': return <><path d="M-19-45h38l26 26v38l-26 26h-38l-26-26v-38z" /><path d="M-16-39h32l23 23v32l-23 23h-32l-23-23v-32z" strokeWidth="1" strokeDasharray="2 2.5" /></>;
  }
}

/** Split long names onto two lines (e.g. UNITED ARAB / EMIRATES). */
function nameLines(name: string): string[] {
  if (name.length <= 12) return [name];
  const words = name.split(' ');
  if (words.length === 1) return [name.slice(0, 14)];
  let best = [name], diff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    const d2 = Math.abs(a.length - b.length);
    if (d2 < diff && a.length <= 16 && b.length <= 16) { diff = d2; best = [a, b]; }
  }
  return best;
}

/** One passport stamp: the country's own outline, its name and the visit date. */
export function Stamp({ code, date, size = 96, kind = 'entry' }: { code: string; date?: number; size?: number; kind?: 'entry' | 'exit' }) {
  const h = hash(code);
  const ink = INKS[h % INKS.length];
  const shape = SHAPES[(h >>> 4) % SHAPES.length];
  const tilt = ((h >>> 8) % 21) - 10;
  const name = countryName(code).toUpperCase();
  const lines = nameLines(name);
  const d = date ? new Date(date) : null;
  const dateTxt = d ? new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric' }).format(d).toUpperCase() : 'VISITED';
  const two = lines.length > 1;
  const longest = Math.max(...lines.map(l => l.length));
  // Shrink text to fit the 66-unit banner (bold caps are ~0.68 em wide)
  const fs = Math.min(two ? 7.4 : 9.5, 66 / (longest * 0.68));
  const shapeBox = two ? 32 : 38;
  const path = outlinePath(code, shapeBox);
  const shapeY = two ? -12 : -9;          // outline sits above the banner
  const bannerH = two ? fs * 2 + 5 : fs + 4;
  const bannerY = two ? 7 : 11;            // top of the banner
  const dateY = bannerY + bannerH + 6;
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" role="img" aria-label={`${countryName(code)} passport stamp`} style={{ overflow: 'visible' }}>
      <defs>
        <filter id={`ink-${code}`} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed={h % 97} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.85" result="m" />
          <feComposite in="SourceGraphic" in2="m" operator="in" />
        </filter>
      </defs>
      <g transform={`rotate(${tilt})`} filter={`url(#ink-${code})`} opacity=".92">
        <g fill="none" stroke={ink} strokeWidth="2.6">{border(shape)}</g>
        <text y="-30" textAnchor="middle" fontSize="4.4" fontWeight="800" fill={ink} letterSpacing="1.2" fontFamily="system-ui, sans-serif">{kind === 'entry' ? 'ADMITTED' : 'DEPARTED'}</text>
        {path
          ? <path d={path} transform={`translate(0 ${shapeY})`} fill={ink} fillOpacity=".22" stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />
          : <g transform={`translate(0 ${shapeY})`} fill="none" stroke={ink} strokeWidth="1.6" strokeLinejoin="round">
              <circle r="13" strokeDasharray="2 2" /><path d="M0 9s-6-5-6-10a6 6 0 0 1 12 0c0 5-6 10-6 10z" fill={ink} fillOpacity=".25" /><circle cy="-1.5" r="2" />
            </g>}
        <rect x="-36" y={bannerY} width="72" height={bannerH} rx="2" fill="#F4EEDC" stroke={ink} strokeWidth="1" />
        {lines.map((l, i) => (
          <text key={i} y={bannerY + 2 + fs * 0.82 + i * (fs + 1)} textAnchor="middle" fontSize={fs} fontWeight="900" fill={ink} fontFamily="ui-rounded, system-ui, sans-serif">{l}</text>
        ))}
        <text y={dateY} textAnchor="middle" fontSize="5.2" fontWeight="700" fill={ink} fontFamily="ui-monospace, monospace">{dateTxt}</text>
      </g>
    </svg>
  );
}
