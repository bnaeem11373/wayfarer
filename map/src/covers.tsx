/**
 * Passport covers. Each one is the view from an airplane window of what its achievement is about.
 * Drawn on a 100 x 140 page; the window spans x 17 to 83 and y 32 to 104.
 */
import type * as ReactTypes from 'react';
import shapes from './shapes.json';

export interface Cover {
  id: string;
  name: string;
  /** The achievement that unlocks it. Without one the cover is free. */
  badge?: string;
  gold?: boolean;
  /** Page color, foil (lines and lettering), then the sky in the window, top and bottom, and a highlight. */
  bg: string;
  foil: string;
  sky: [string, string];
  hi: string;
  art(c: Cover): string;
}

// ---- Small drawing kit ----
const n = (v: number) => Number(v.toFixed(2));
const path = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d: string, color: string, w = 1, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const dot = (x: number, y: number, r: number, fill: string, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}" ${more}/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, more = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" ${more}/>`;
const at = (x: number, y: number, art: string, turn = 0, size = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${art}</g>`;
const text = (s: string, x: number, y: number, size: number, fill: string, more = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="800" fill="${fill}" font-family="ui-rounded, system-ui, sans-serif" ${more}>${s}</text>`;
const star = (x: number, y: number, r: number, fill: string, more = '') => path(Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.44 : r;
  return `${i ? 'L' : 'M'}${n(x + Math.cos(a) * q)} ${n(y + Math.sin(a) * q)}`;
}).join('') + 'Z', fill, more);
/** The same scattered stars every time. */
const night = (color: string, count = 26, bottom = 78) => Array.from({ length: count }, (_, i) => {
  const r = (k: number) => { const v = Math.sin((i + 1) * k) * 43758.5; return v - Math.floor(v); };
  return dot(18 + r(12.9) * 64, 33 + r(78.2) * (bottom - 33), 0.25 + r(3.7) * 0.4, color, `opacity="${n(0.4 + r(5.1) * 0.6)}"`);
}).join('');
const sun = (x: number, y: number, r: number, c: string) => dot(x, y, r * 1.9, c, 'opacity=".14"') + dot(x, y, r * 1.45, c, 'opacity=".2"') + dot(x, y, r, c);
const moon = (x: number, y: number, r: number, c: string) => path(`M${x + r * 0.35} ${y - r}A${r} ${r} 0 1 0 ${x + r * 0.35} ${y + r}A${r * 0.82} ${r * 0.82} 0 1 1 ${x + r * 0.35} ${y - r}Z`, c);
const cloud = (x: number, y: number, s: number, c: string, o = 0.85) => at(x, y, path('M-9 3a4 4 0 0 1 1-7.8A6 6 0 0 1 3.5-6 4.5 4.5 0 0 1 9-1.5 2.6 2.6 0 0 1 8.5 3Z', c, `opacity="${o}"`), 0, s);
const PLANE = 'M9 0C9-1 7.6-1.3 6-1.3H2.6L-1.6-7.4H-3.6L-1.4-1.3H-5L-6.8-3.6H-8.2L-7.2 0-8.2 3.6H-6.8L-5 1.3H-1.4L-3.6 7.4H-1.6L2.6 1.3H6C7.6 1.3 9 1 9 0Z';
const plane = (x: number, y: number, turn: number, size: number, c: string) => at(x, y, path(PLANE, c), turn, size);
const pin = (x: number, y: number, s: number, c: string, hole: string) => at(x, y, path('M0 0C-1.6-3-4.6-5-4.6-8.6A4.6 4.6 0 0 1 4.6-8.6C4.6-5 1.6-3 0 0Z', c) + dot(0, -8.6, 1.8, hole), 0, s);
const laurel = (x: number, y: number, r: number, c: string) => [-1, 1].map((side) => Array.from({ length: 8 }, (_, i) => {
  const a = Math.PI / 2 + side * (0.25 + i * 0.3), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
  const turn = (a * 180) / Math.PI + side * 90;
  return at(n(px), n(py), path('M0 0C2-2.6 5-2.8 7-.6 5 1.4 2 1.6 0 0Z', c), n(turn - side * 24), 0.95) + at(n(px), n(py), path('M0 0C2-2.4 4.4-2.4 6-.6 4.4 1.2 2 1.4 0 0Z', c, 'opacity=".65"'), n(turn + side * 26), 0.8);
}).join('')).join('') + line(`M${x - 4} ${y + r + 2}Q${x} ${y + r - 1.5} ${x + 4} ${y + r + 2}`, c, 1);
const flame = (x: number, y: number, s: number, out: string, mid: string, core: string) => at(x, y,
  path('M0 0C-9 0-13-6-12-13-11-19-6-21-6-28-1-26 1-21 1-18 3-20 3.5-23 3-26 9-21 13-14 12-9 11-3 6 0 0 0Z', out)
  + path('M0 0C-6 0-8-4-7.4-8.4-6.8-12-3-14-2.4-18 2-15 3-12 3-10 4.4-11 5-12.6 5-14 8-10 8.4-7 7.6-4.6 6.6-1.4 3.6 0 0 0Z', mid)
  + path('M0 0C-3.4 0-4.6-2.4-4-5-3.4-7.4-.6-8-.4-11 3-8 4.4-5.6 4-3.4 3.6-1.2 2 0 0 0Z', core), 0, s);
const eiffel = (x: number, y: number, s: number, c: string) => at(x, y,
  path('M-.5-46H.5L1.2-33C2.2-20 5-9 11 0H6.4C5.6-4 3-6.4 0-6.4S-5.6-4-6.4 0H-11C-5-9-2.2-20-1.2-33Z', c)
  + rect(-3.9, -20.5, 7.8, 1.3, c) + rect(-6.4, -11, 12.8, 1.5, c) + rect(-2, -34, 4, 1, c) + line('M0-46V-50', c, 0.6), 0, s);
const pyramid = (x: number, y: number, w: number, h: number, light: string, dark: string) => path(`M${x} ${y - h}L${x + w * 0.5} ${y}H${x + w * 0.14}Z`, dark) + path(`M${x} ${y - h}L${x - w * 0.5} ${y}H${x + w * 0.14}Z`, light);
const arcTo = (x1: number, y1: number, x2: number, y2: number, up: number, c: string, w = 0.9, dash = '') => line(`M${x1} ${y1}Q${(x1 + x2) / 2} ${Math.min(y1, y2) - up} ${x2} ${y2}`, c, w, dash && `stroke-dasharray="${dash}"`);
const colosseum = (x: number, y: number, s: number, c: string, hole: string) => at(x, y,
  path('M-15 0V-14Q-14-17-8-18L2-18.6V-14Q10-13.6 15-10.4V0Z', c)
  + [-12, -7.6, -3.2, 1.2, 5.6, 10].map((v) => path(`M${v - 1.3}-1.4V-4.6A1.3 1.3 0 0 1 ${v + 1.3}-4.6V-1.4Z`, hole) + path(`M${v - 1.2}-7.4V-10A1.2 1.2 0 0 1 ${v + 1.2}-10V-7.4Z`, hole)).join('')
  + [-11, -7, -3].map((v) => rect(v, -15.6, 1.6, 2, hole)).join(''), 0, s);
const bigBen = (x: number, y: number, s: number, c: string, face: string) => at(x, y,
  rect(-3.4, -28, 6.8, 28, c) + rect(-4.2, -36, 8.4, 9, c) + path('M-4.2-36L0-47 4.2-36Z', c) + line('M0-47V-50', c, 0.7) + dot(0, -31.5, 2.9, face) + line('M0-31.5V-33.5M0-31.5L1.3-30.8', c, 0.6)
  + [-2, 0, 2].map((v) => line(`M${v}-24V-3`, face, 0.4, 'opacity=".5"')).join(''), 0, s);
const towers = (list: [x: number, w: number, h: number][], base: number, c: string, lit = '') => list.map(([x, w, h], k) => rect(x, base - h, w, h, c)
  + (lit ? Array.from({ length: Math.floor(h / 4) }, (_, i) => Array.from({ length: Math.floor(w / 2.4) }, (_, j) => ((i * 7 + j * 3 + k * 5) % 4 ? rect(x + 1 + j * 2.3, base - h + 2 + i * 4, 1.1, 1.7, lit, 'opacity=".9"') : '')).join('')).join('') : '')).join('');
const dune = (d: string, c: string, o = 1) => path(d, c, `opacity="${o}"`);
const scale = (x: number, y: number, s: number, art: string) => `<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;
const usa = (fill: (i: number) => string, edge: string) => scale(7.5, 7, 0.85, shapes.states.map((d, i) => path(d, fill(i), `stroke="${edge}" stroke-width=".45" stroke-linejoin="round"`)).join(''));
const usSpot = ([x, y]: number[]): [number, number] => [n(7.5 + x * 0.85), n(7 + y * 0.85)];
const planet = (x: number, y: number, r: number, land: string, sea: string, c: string, map: string) => dot(x, y, r, sea) + at(x, y, at(-50, -68, path(map, land)), 0, r / 27) + `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width=".9"/>`;

const GOLD = { gold: true, foil: '#2A1C08', hi: '#FFE9A8' };

export const COVERS: Cover[] = [
  // ---- Free ----
  { id: 'globe', name: 'Globe', bg: '#14224A', foil: '#F2D48A', sky: ['#1B2F6B', '#0E1838'], hi: '#FFF3CF',
    art: (c) => night(c.hi, 30, 104) + planet(50, 68, 25, c.foil, '#1A3A78', c.foil, shapes.globeAfrica) + `<ellipse cx="50" cy="68" rx="33" ry="9" fill="none" stroke="${c.hi}" stroke-width=".7" stroke-dasharray="2 1.6" transform="rotate(-22 50 68)" opacity=".8"/>` + plane(78.5, 52, -60, 0.55, c.hi) },
  { id: 'compass', name: 'Compass', bg: '#4C1818', foil: '#F2D48A', sky: ['#7A2A22', '#3A1010'], hi: '#FFF1CC',
    art: (c) => `<circle cx="50" cy="68" r="25" fill="${c.bg}" stroke="${c.foil}" stroke-width="1.6"/><circle cx="50" cy="68" r="21.5" fill="none" stroke="${c.foil}" stroke-width=".5"/>`
      + Array.from({ length: 24 }, (_, i) => at(50, 68, line(i % 6 ? 'M0-21.5V-19.8' : 'M0-21.5V-18', c.foil, 0.6), i * 15)).join('')
      + [45, 135, 225, 315].map((a) => at(50, 68, path('M0-12L2.4-2.4H-2.4Z', c.foil, 'opacity=".5"'), a)).join('')
      + [0, 90, 180, 270].map((a) => at(50, 68, path('M0-17.5L3.4-3.4 0 0Z', c.hi) + path('M0-17.5L-3.4-3.4 0 0Z', c.foil), a)).join('') + dot(50, 68, 2, c.bg) },
  { id: 'plane', name: 'Jet', bg: '#0C3334', foil: '#F2D48A', sky: ['#1D7A78', '#F0B67A'], hi: '#FFF6DF',
    art: (c) => sun(66, 82, 8, '#FFE2A0') + cloud(30, 88, 1.5, c.hi, 0.75) + cloud(72, 98, 1.9, c.hi, 0.9) + cloud(44, 102, 1.7, c.hi, 0.95) + cloud(28, 48, 0.8, c.hi, 0.4)
      + line('M18 86Q34 76 46 66', c.hi, 1.2, 'opacity=".7"') + line('M20 92Q36 82 49 71', c.hi, 0.8, 'opacity=".5"') + plane(56, 59, -38, 1.75, c.hi) },
  { id: 'mountain', name: 'Summit', bg: '#243222', foil: '#F2D48A', sky: ['#F0A35E', '#F6DDA4'], hi: '#FFFDF2',
    art: (c) => sun(65, 55, 6.5, '#FFF2C4') + path('M10 104L34 62 46 80 58 58 92 104Z', '#7D8B62') + path('M14 104L44 50 76 104Z', '#3C5138') + path('M44 50L54.5 68 49 65.5 46 71 42 66 36 70 33.6 68.6Z', c.hi)
      + path('M15 104Q34 90 52 98T86 94V104Z', c.bg) + line('M44 50V42', c.bg, 0.8) + path('M44 42L50.5 44 44 46.4Z', '#D9482B') },
  { id: 'wave', name: 'Ocean', bg: '#0E3458', foil: '#F2D48A', sky: ['#8ED1E6', '#F7E3B0'], hi: '#FFFFFF',
    art: (c) => sun(62, 58, 7, '#FFD479') + path('M15 78H85V104H15Z', '#2C86B4') + path('M15 104V76C26 50 52 46 62 62 65 68 62 74 57 73 60 68 55 63 50 65 42 68 44 84 62 88 72 90 80 88 85 86V104Z', '#14598A')
      + line('M15 76C26 50 52 46 62 62 65 68 62 74 57 73', c.hi, 2.2) + line('M22 82C28 68 38 60 47 60M27 90C31 78 36 72 42 69', '#BFE6F2', 0.9, 'opacity=".8"') + dot(66, 64, 0.9, c.hi) + dot(68, 70, 0.7, c.hi) + dot(63.5, 55, 0.7, c.hi) + path('M15 104V96Q28 90 42 96T68 96 85 94V104Z', '#0B3D63') },
  { id: 'sun', name: 'Sun', bg: '#5C260C', foil: '#F6D27A', sky: ['#E8682C', '#F9C667'], hi: '#FFF4CE',
    art: (c) => Array.from({ length: 16 }, (_, i) => at(50, 74, path('M-1.8-20L0-40 1.8-20Z', c.hi, 'opacity=".38"'), i * 22.5)).join('') + sun(50, 74, 13, c.hi)
      + path('M15 84Q30 76 48 84T85 80V104H15Z', '#B8481A') + path('M15 94Q34 84 54 93T85 90V104H15Z', '#7A2F10') + line('M37 60Q40 57 43 60Q46 57 49 60', c.bg, 0.8) + line('M58 52Q60 50 62 52Q64 50 66 52', c.bg, 0.7) },
  { id: 'crescent', name: 'Crescent', bg: '#0C3328', foil: '#F2D48A', sky: ['#0E4A3A', '#1F7A5C'], hi: '#FFF6D6',
    art: (c) => night(c.hi, 24, 74) + moon(46, 54, 12, c.foil) + star(58, 54, 4.2, c.hi)
      + path('M15 104V92H29V86Q29 80 35.5 77 42 80 42 86V92H44V84Q44 74 54 69 64 74 64 84V92H85V104Z', c.bg) + rect(70, 66, 4, 30, c.bg) + path('M69 66L72 58 75 66Z', c.bg) + rect(22, 72, 3.4, 24, c.bg) + path('M21.2 72L23.7 65 26.2 72Z', c.bg) + line('M54 69V64', c.foil, 0.7) + [[49, 92], [54, 92], [59, 92]].map(([x, y]) => path(`M${x - 1.5} ${y + 7}V${y}A1.5 1.5 0 0 1 ${x + 1.5} ${y}V${y + 7}Z`, c.foil, 'opacity=".85"')).join('') },

  // ---- Travel ----
  { id: 'stamp', name: 'First stamp', badge: 'first', bg: '#1A2744', foil: '#F2D48A', sky: ['#F4E7C9', '#E5CFA0'], hi: '#B5382C',
    art: (c) => line('M22 46H36M22 51H33M66 92H78M69 97H78', '#8A7650', 0.7, 'opacity=".5"') + at(50, 68,
      `<circle r="24" fill="none" stroke="${c.hi}" stroke-width="2"/><circle r="20.8" fill="none" stroke="${c.hi}" stroke-width=".7"/><circle r="13.2" fill="none" stroke="${c.hi}" stroke-width=".6" stroke-dasharray="1.4 1.2"/>`
      + text('ARRIVED', 0, -14.6, 4, c.hi, 'letter-spacing=".8"') + text('ENTRY 001', 0, 18.2, 4, c.hi, 'letter-spacing=".5"') + text('1', 0, 7.2, 20, c.hi) + star(-17, 0, 1.9, c.hi) + star(17, 0, 1.9, c.hi), -14) + plane(70, 46, -35, 0.75, c.bg) },
  { id: 'star', name: 'Explorer', badge: 'explorer', bg: '#141414', foil: '#F2D48A', sky: ['#23313A', '#0F171C'], hi: '#FFF3CF',
    art: (c) => night(c.hi, 22, 62) + path('M15 104V86L27 74 36 83 50 66 62 80 70 73 85 88V104Z', '#2F4650') + path('M50 66L56 73 51 72 48 76 45 72Z', c.hi, 'opacity=".9"') + path('M15 104V96Q32 88 50 95T85 93V104Z', '#1B2A30')
      + line('M30 104Q40 97 48 98T58 90Q64 84 56 80', c.foil, 1, 'stroke-dasharray="1.8 1.8"') + at(50, 50, [0, 90, 180, 270].map((a) => at(0, 0, path('M0-13L2.5-2.5 0 0Z', c.hi) + path('M0-13L-2.5-2.5 0 0Z', c.foil), a)).join('') + [45, 135, 225, 315].map((a) => at(0, 0, path('M0-7.5L1.8-1.8H-1.8Z', c.foil, 'opacity=".7"'), a)).join('') + `<circle r="9" fill="none" stroke="${c.foil}" stroke-width=".5"/>`) + text('10', 68, 98, 10, c.hi) },
  { id: 'atlas', name: 'Globetrotter', badge: 'globetrotter', bg: '#342418', foil: '#F0D9A0', sky: ['#6B4A2E', '#2E1E12'], hi: '#FFF5DA',
    art: (c) => planet(50, 68, 23, c.foil, '#4A3220', c.foil, shapes.globeAmericas) + line('M33 82Q34 58 52 62T69 50', c.hi, 1, 'stroke-dasharray="2 1.5"') + pin(33, 82, 0.55, '#E2583A', c.hi) + pin(52, 62, 0.55, '#E2583A', c.hi) + `<path d="M22 84A32 32 0 0 1 72 45" fill="none" stroke="${c.hi}" stroke-width=".9"/>` + plane(74, 46.6, 40, 0.85, c.hi) + text('25', 50, 101.5, 8.5, c.hi) },
  { id: 'laurel', name: 'Half century', badge: 'half', bg: '#173224', foil: '#E7D48A', sky: ['#2A6446', '#123022'], hi: '#FFF8DA',
    art: (c) => laurel(50, 67, 23, c.foil) + text('50', 50, 74, 21, c.hi, 'letter-spacing="-.5"') + text('COUNTRIES', 50, 82, 4.1, c.foil, 'letter-spacing=".6"') + star(50, 46, 4, c.hi) + star(42.5, 49, 2, c.foil) + star(57.5, 49, 2, c.foil) },
  { id: 'wish', name: 'Dreamer', badge: 'dreamer', bg: '#3A2148', foil: '#F0C6E8', sky: ['#2B1A52', '#A85C9C'], hi: '#FFF0C9',
    art: (c) => night('#FFFFFF', 26, 80) + moon(64, 53, 11, c.hi) + cloud(30, 92, 1.7, '#F7DDF0', 0.9) + cloud(68, 99, 2.1, '#F7DDF0', 0.95) + cloud(46, 101, 1.5, '#FFFFFF', 0.9)
      + line('M24 70Q34 60 46 58', c.hi, 1.3, 'opacity=".8"') + line('M28 75Q37 66 47 62', c.hi, 0.7, 'opacity=".5"') + star(49, 58.5, 4.6, c.hi) + star(29, 46, 2.4, c.foil) + star(41, 42, 1.9, c.foil) + star(38, 79, 2.1, c.foil) + star(73, 76, 2.3, c.foil) },

  // ---- Regions ----
  { id: 'winds', name: 'Continental', badge: 'continental', bg: '#332510', foil: '#F0C56E', sky: ['#7A5620', '#2B1E0C'], hi: '#FFF3CF',
    art: (c) => scale(13.3, 20, 0.735, path(shapes.world[0], c.foil)) + [[30, 62], [52, 58], [56, 73], [72, 61]].map(([x, y]) => pin(x, y, 0.72, '#E2583A', c.hi)).join('') + arcTo(30, 62, 52, 58, 12, c.hi, 0.6, '1.4 1.2') + arcTo(52, 58, 72, 61, 11, c.hi, 0.6, '1.4 1.2') + text('4', 50, 98, 13, c.hi) + line('M34 94H43M57 94H66', c.foil, 0.7) },
  { id: 'orbit', name: 'All six', badge: 'six', bg: '#101820', foil: '#D5E2F0', sky: ['#1F4A6E', '#0B1622'], hi: '#FFFFFF',
    art: (c) => night(c.hi, 20, 104) + planet(50, 68, 17, '#8FD0B4', '#1C5A84', c.foil, shapes.globeAfrica) + `<circle cx="50" cy="68" r="25.5" fill="none" stroke="${c.foil}" stroke-width=".6" stroke-dasharray="1.6 1.4"/>`
      + ['#F2C14E', '#E2583A', '#59B98A', '#5AA9E6', '#B07BE0', '#EE82A8'].map((v, i) => { const a = (-90 + i * 60) * Math.PI / 180; return dot(50 + Math.cos(a) * 25.5, 68 + Math.sin(a) * 25.5, 4.6, v, `stroke="${c.hi}" stroke-width=".8"`) + text(String(i + 1), n(50 + Math.cos(a) * 25.5), n(69.8 + Math.sin(a) * 25.5), 5, '#10202C'); }).join('') },
  { id: 'andes', name: 'South America sweep', badge: 'south-am', bg: '#262014', foil: '#E7D3A1', sky: ['#1E6B66', '#0E3330'], hi: '#FFF3CF',
    art: (c) => scale(3.5, 4.4, 0.93, shapes.southAmerica.map((d, i) => path(d, ['#F2C14E', '#E98A4B', '#4FAE74', '#D95D46', '#F0D27A', '#7CC4A0', '#E7A94C', '#C9503C', '#8ED0B0', '#F2B36A', '#5BB6A0', '#E5703F'][i], `stroke="${c.bg}" stroke-width=".5" stroke-linejoin="round"`)).join('')) },
  { id: 'aurora', name: 'Nordic circle', badge: 'nordic', bg: '#0A242C', foil: '#8CFFC8', sky: ['#071A2C', '#12485A'], hi: '#FFFFFF',
    art: (c) => night(c.hi, 30, 74) + [['#4CF0B0', 'M15 62Q28 40 42 54T66 46 85 52V34Q72 32 62 38T40 40 15 44Z', 0.45], ['#7BE6FF', 'M15 72Q30 54 46 64T85 58V46Q66 50 50 48T15 56Z', 0.35], ['#B58CFF', 'M28 46Q42 34 58 42T85 38V33H30Z', 0.4]].map(([f, d, o]) => path(String(d), String(f), `opacity="${o}"`)).join('')
      + path('M15 104V86L26 78 36 86 48 76 60 87 70 80 85 88V104Z', '#DCEFF5', 'opacity=".9"') + [[22, 98, 1], [30, 101, 1.25], [73, 99, 1.15], [80, 102, 1.3]].map(([x, y, s]) => at(x, y, path('M0-15L4-8H2L5.5-3H-5.5L-2-8H-4Z', '#0B2A30') + rect(-0.7, -3, 1.4, 3, '#0B2A30'), 0, s)).join('') + path('M43 101V93L51 87.5 59 93V101Z', '#B23A2C') + path('M41 94L51 86.5 61 94', 'none', 'stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"') + rect(48.6, 95, 4.8, 6, '#FFD980') + path('M15 104V100Q50 96 85 101V104Z', '#FFFFFF') },
  { id: 'dune', name: 'Gulf hopper', badge: 'gulf', bg: '#3A2A14', foil: '#F0C56E', sky: ['#D9793A', '#F8D892'], hi: '#FFF6DC',
    art: (c) => sun(36, 56, 8, '#FFF0B8') + rect(15, 80, 70, 24, '#2B8C90') + path('M15 80V76Q24 71 34 75T56 74 85 77V80Z', '#C98B46') + line('M20 86H30M62 85H74M24 97H36M66 98H78', '#BFE9E4', 0.8, 'opacity=".7"')
      + path('M34 84Q50 94 72 82L68 92Q52 98 40 92Z', '#5B3318') + line('M52 89V50', '#5B3318', 1.1) + path('M53 50Q72 62 70 82 60 84 53 84Z', c.hi) + path('M50.5 56Q40 68 38 82 45 84 50.5 83Z', '#F3DFB4') + path('M52 50L58 48 52 46.6Z', '#C23B2A') },

  // ---- Cities ----
  { id: 'gate', name: 'First city', badge: 'city-1', bg: '#1B2433', foil: '#E7D7A8', sky: ['#F0A66E', '#F9E2B0'], hi: '#FFFFFF',
    art: (c) => sun(50, 78, 11, '#FFF3CC') + towers([[18, 9, 18], [28, 7, 28], [36, 9, 20], [56, 9, 23], [66, 7, 32], [74, 10, 19]], 100, '#3A4C6B', '#FFE29A') + rect(46, 62, 9, 38, c.bg) + towers([[46, 9, 38]], 100, c.bg, '#FFE29A') + path('M15 104V98H85V104Z', c.bg) + pin(50.5, 61, 1.5, '#E2452F', c.hi) },
  { id: 'blocks', name: 'City hopper', badge: 'city-5', bg: '#1A2230', foil: '#D5E2F2', sky: ['#4A8FD0', '#CBE6F5'], hi: '#FFFFFF',
    art: (c) => cloud(30, 46, 0.8, c.hi) + cloud(72, 52, 0.9, c.hi) + [[18, 16, '#E26A4A'], [31, 26, '#F0B84C'], [44, 20, '#4FAE8C'], [57, 31, '#7B6BD6'], [70, 22, '#E2588A']].map(([x, h, f]) => towers([[Number(x), 11, Number(h)]], 100, String(f), '#FFF3CF')).join('')
      + [[23.5, 84, 36.5, 74], [36.5, 74, 49.5, 80], [49.5, 80, 62.5, 69], [62.5, 69, 75.5, 78]].map(([a, b, d, e]) => arcTo(a, b, d, e, 10, c.bg, 1, '1.8 1.5')).join('') + [[23.5, 84], [36.5, 74], [49.5, 80], [62.5, 69], [75.5, 78]].map(([x, y]) => dot(x, y, 1.6, c.hi, `stroke="${c.bg}" stroke-width=".8"`)).join('') + rect(15, 99, 70, 6, c.bg) },
  { id: 'tower', name: 'Skyline', badge: 'city-10', bg: '#241820', foil: '#F2C9D8', sky: ['#1B1238', '#8E3A6C'], hi: '#FFE29A',
    art: (c) => night('#FFFFFF', 22, 62) + moon(33, 50, 7, '#FFF3CF') + towers([[16, 8, 20], [25, 7, 31], [33, 9, 24], [43, 7, 38], [51, 9, 28], [61, 7, 34], [69, 8, 22], [78, 7, 28]], 92, '#1A1028', c.hi) + line('M46.5 54V46', '#1A1028', 1) + path('M61 58L64.5 51 68 58Z', '#1A1028') + rect(15, 92, 70, 12, '#2A1740')
      + [[20, 9], [28, 14], [47, 18], [56, 10], [65, 15], [81, 11]].map(([x, w]) => line(`M${x - w / 4} ${94 + (x % 5)}H${x + w / 4}`, c.hi, 0.7, 'opacity=".6"')).join('') + text('10', 50, 102, 6, c.foil) },
  { id: 'lantern', name: 'Golden route', badge: 'route-jp', bg: '#2A140C', foil: '#F2A35C', sky: ['#F7C77A', '#FBE8C6'], hi: '#FFFFFF',
    art: (c) => dot(64, 54, 10, '#D93A2B') + path('M15 92L44 52Q50 48 56 52L85 90V104H15Z', '#4A6C94') + path('M44 52Q50 48 56 52L63 61 58.6 60 55 65 50 60.5 45 65.4 41.4 60.4 36.6 62.2Z', c.hi) + path('M15 104V93Q50 86 85 93V104Z', '#2E5A48')
      + at(33, 99, path('M-12-22Q0-19.5 12-22L11.4-18.6Q0-16.6-11.4-18.6Z', '#C8311F') + rect(-9.4, -15, 18.8, 2, '#C8311F') + path('M-7.6-18H-5L-5.8 0H-9Z', '#C8311F') + path('M7.6-18H5L5.8 0H9Z', '#C8311F') + rect(-1, -18, 2, 4, '#C8311F'))
      + at(69, 100, [0, 1, 2].map((i) => path(`M${-9 + i * 1.8} ${-6 - i * 7}Q0 ${-9 - i * 7} ${9 - i * 1.8} ${-6 - i * 7}L${6 - i * 1.4} ${-10 - i * 7}H${-6 + i * 1.4}Z`, '#5A2A18') + rect(-5 + i * 1.1, -6 - i * 7, 10 - i * 2.2, i ? 3.2 : 6, '#F0B56A')).join('') + line('M0-24V-30', '#5A2A18', 0.9)) },
  { id: 'dome', name: 'Capital triangle', badge: 'route-eu', bg: '#1A2030', foil: '#E4D2F2', sky: ['#8FA8E0', '#F6DDE4'], hi: '#FFFFFF',
    art: (c) => path('M32 47L68 47 50 83Z', 'none', `stroke="${c.bg}" stroke-width=".9" stroke-dasharray="2 1.6"`) + bigBen(30, 79, 0.72, '#39406A', '#FFF3CF') + eiffel(70, 79, 0.76, '#39406A') + path('M15 104V80Q50 74 85 80V104Z', '#6F7DB4') + colosseum(50, 101, 1.15, '#F0D2A8', '#7A5340') + dot(50, 47, 1.3, c.bg) + plane(50, 47, 0, 0.62, c.bg) },
  { id: 'bridge', name: 'Two coasts', badge: 'coasts', bg: '#102028', foil: '#9FD4E8', sky: ['#1F5A78', '#0D2430'], hi: '#FFF1C4',
    art: (c) => { const [a, b] = usSpot(shapes.usCities.la), [d, e] = usSpot(shapes.usCities.ny); return usa((i) => (i % 2 ? '#3D86A4' : '#35789A'), '#8FC8DC') + arcTo(a, b, d, e, 30, c.hi, 1.2, '2.4 1.6') + star(a, b, 4, c.hi) + star(d, e, 4, c.hi) + plane(49, 51.4, -12, 0.95, c.hi) + text('LA', a + 3, b + 9, 5.2, c.hi) + text('NY', d - 2, e + 9, 5.2, c.hi) + line('M22 97Q26 94.5 30 97T38 97M62 97Q66 94.5 70 97T78 97', c.foil, 0.9); } },
  { id: 'spires', name: 'Gulf lights', badge: 'gulf-lights', bg: '#102820', foil: '#E7D48A', sky: ['#0B2A3C', '#C26A3E'], hi: '#FFF3C4',
    art: (c) => night('#FFFFFF', 18, 60) + [-28, -14, 14, 28].map((a) => at(50, 92, path('M-.8 0L-3.4-58H3.4L.8 0Z', c.hi, 'opacity=".13"'), a)).join('') + path('M49.4 38H50.6L51.4 52 53.4 54V66L55.6 68V80L58 82V98H42V82L44.4 80V68L46.6 66V54L48.6 52Z', '#0E1F2A') + line('M50 54V96M47.4 70V96M52.6 70V96', c.hi, 0.5, 'opacity=".85"')
      + path('M22 98V74Q34 76 34 98Z', '#0E1F2A') + line('M22 74V98M25 80V98M28.4 84V98', c.hi, 0.5, 'opacity=".7"') + at(71, 98, rect(-9, -8, 18, 8, '#F4EBD8') + path('M-5-8Q-6-15 0-18 6-15 5-8Z', '#F4EBD8') + path('M-8-8Q-8.4-11-6-12.4-3.6-11-4-8ZM8-8Q8.4-11 6-12.4 3.6-11 4-8Z', '#F4EBD8') + line('M0-18V-21M-11 0V-15M11 0V-15', '#F4EBD8', 1.1) + path('M-1.6 0V-3.6A1.6 1.6 0 0 1 1.6-3.6V0Z', '#9A7A48')) + rect(15, 98, 70, 6, '#123646') + line('M30 101H40M58 101H72', c.hi, 0.7, 'opacity=".6"') },

  // ---- Landmarks ----
  { id: 'lens', name: 'Sightseer', badge: 'lm-first', bg: '#1C2430', foil: '#D5DEEA', sky: ['#F4A9A0', '#FBE3C0'], hi: '#FFFFFF',
    art: (c) => sun(64, 62, 7, '#FFF4D2') + cloud(30, 58, 0.8, c.hi, 0.7) + path('M15 104V92Q50 85 85 92V104Z', '#5E8A62') + eiffel(50, 97, 0.98, '#3B2F48') + line('M27 51V44H34M66 44H73V51M73 85V92H66M34 92H27V85', c.hi, 1.5) + dot(69, 48, 1.3, '#E2452F') },
  { id: 'pin', name: 'Postcard collector', badge: 'lm-10', bg: '#40102C', foil: '#F2C9D8', sky: ['#8A2F5E', '#3A0E28'], hi: '#FFF8EC',
    art: (c) => { const card = (s1: string, s2: string, art: string) => rect(-19, -13, 38, 26, c.hi, 'rx="1.6"') + rect(-17, -11, 34, 22, s1, 'rx=".8"') + rect(-17, 3, 34, 8, s2) + art; return at(44, 51, card('#8FC9E8', '#E7C27A', pyramid(2, 8, 19, 13, '#F4D593', '#C79A54')), -14, 0.92) + at(57, 70, card('#F7B58A', '#3F8A92', dot(8, -4, 3, '#FFF3CF') + path('M-13 11L-4-4 3 5 7 1 15 11Z', '#5A4A78')), 10, 0.92) + at(46, 88, card('#F6D5E0', '#7FB083', eiffel(-4, 9, 0.36, '#473058') + rect(8, -9, 7, 8.4, '#E2583A', 'stroke="#FFF8EC" stroke-width=".8" stroke-dasharray=".8 .8"') + text('10', 11.5, -3, 4.6, '#FFF8EC')), -5, 0.96); } },
  { id: 'wild', name: 'Wild at heart', badge: 'lm-nature', bg: '#163024', foil: '#B7E2C2', sky: ['#F5C38A', '#FBEBC8'], hi: '#FFFFFF',
    art: (c) => path('M50 62C40 54 37 50 37 45.5A6.5 6.5 0 0 1 50 43 6.5 6.5 0 0 1 63 45.5C63 50 60 54 50 62Z', '#E2583A') + path('M15 104V76L32 58 42 70H58L70 56 85 72V104Z', '#4F7F62') + path('M42 70H58L60 104H40Z', '#2F5B48') + path('M45 70H55L57.5 96H42.5Z', '#BFE8F2') + line('M48 72L47 94M51 72V95M53.4 72L54.6 94', c.hi, 0.8) + path('M30 104Q40 92 50 94T72 104Z', '#7CC6DA') + path('M39 97Q50 91 61 97', 'none', `stroke="${c.hi}" stroke-width="2" stroke-linecap="round" opacity=".8"`)
      + [[21, 101, 1.5], [30, 103, 1.1], [71, 103, 1.15], [79, 101, 1.6]].map(([x, y, s]) => at(x, y, path('M0-15L4-8H2L5.5-3H-5.5L-2-8H-4Z', c.bg) + rect(-0.7, -3, 1.4, 3, c.bg), 0, s)).join('') },
  { id: 'ruin', name: 'Time traveler', badge: 'lm-ancient', bg: '#3A3228', foil: '#E6D3B0', sky: ['#4B3F66', '#E7A66A'], hi: '#FFF1CF',
    art: (c) => night(c.hi, 14, 54) + `<circle cx="50" cy="64" r="23" fill="${c.hi}" opacity=".16"/><circle cx="50" cy="64" r="23" fill="none" stroke="${c.hi}" stroke-width="1.1"/>` + Array.from({ length: 12 }, (_, i) => at(50, 64, line(i % 3 ? 'M0-21V-19.4' : 'M0-21V-17.6', c.hi, 1), i * 30)).join('') + line('M50 64V49M50 64L40 57', c.hi, 1.5) + line('M73.5 54A26 26 0 0 0 54 38.2M54 38.2l3.6-1.6M54 38.2l2.6 3', c.hi, 0.9)
      + pyramid(66, 98, 30, 20, '#F0C98A', '#B98548') + at(34, 98, rect(-14, -2.4, 28, 2.4, '#F3E3C2') + rect(-13, -17.4, 26, 2.2, '#F3E3C2') + path('M-14-17.4L0-24 14-17.4Z', '#F3E3C2') + [-10.6, -5.4, -0.2, 5, 10.2].map((x) => rect(x - 1.1, -15.4, 2.3, 13, '#F3E3C2')).join('')) + path('M15 104V97H85V104Z', '#8A5E38') + dot(50, 64, 1.5, c.hi) },
  { id: 'arch', name: 'Grand tour', badge: 'lm-europe', bg: '#2A2438', foil: '#E4D2F2', sky: ['#7C8CD8', '#FAD9B8'], hi: '#FFFFFF',
    art: (c) => sun(50, 60, 9, '#FFF0C0') + cloud(28, 48, 0.8, c.hi) + cloud(73, 46, 0.7, c.hi) + bigBen(26, 90, 0.72, '#5A5688', '#FFF0C0') + eiffel(74, 91, 0.8, '#5A5688') + path('M15 104V89Q50 84 85 89V104Z', '#7E9A76')
      + at(50, 95, path('M-14 0V-27H14V0H6.4V-13A6.4 6.4 0 0 0-6.4-13V0Z', '#F2E0C4') + rect(-15.4, -30, 30.8, 3.4, '#F2E0C4') + rect(-15, -23, 30, 1.2, '#BFA584') + rect(-12, -18, 3.4, 9, '#D6BE9C') + rect(8.6, -18, 3.4, 9, '#D6BE9C')) + path('M44 95H56L64 104H36Z', '#4A4460') + line('M50 97V104', c.hi, 0.9, 'stroke-dasharray="1.8 1.4"') },
  { id: 'wonder', name: 'Seven wonders', badge: 'lm-wonders', bg: '#3E2608', foil: '#F3D48A', sky: ['#E08A4C', '#FBE0B0'], hi: '#FFFFFF',
    art: (c) => Array.from({ length: 7 }, (_, i) => { const a = ((-160 + i * 23.3) * Math.PI) / 180; return star(50 + Math.cos(a) * 27, 69 + Math.sin(a) * 29, i === 3 ? 4 : 3, c.bg); }).join('')
      + at(50, 92, rect(-25, -3, 50, 3, c.hi) + rect(-13, -17, 26, 14, c.hi) + path('M-8-17Q-12-27 0-36 12-27 8-17Z', c.hi) + line('M0-36V-40', c.bg, 0.8) + path('M-3.6-3V-10Q-3.6-13 0-15.4 3.6-13 3.6-10V-3Z', '#D99A5A') + [-9.6, 9.6].map((x) => path(`M${x - 1.8}-4V-8Q${x - 1.8}-10 ${x}-11 ${x + 1.8}-10 ${x + 1.8}-8V-4Z`, '#E8BE8C') + path(`M${x - 2.8}-17Q${x - 3.6}-21 ${x}-24 ${x + 3.6}-21 ${x + 2.8}-17Z`, c.hi)).join('') + [-22, 22].map((x) => rect(x - 1.3, -25, 2.6, 22, c.hi) + path(`M${x - 2}-25Q${x}-30 ${x + 2}-25Z`, c.hi) + rect(x - 2, -18, 4, 0.9, '#E8BE8C')).join(''))
      + rect(15, 92, 70, 12, '#4D8C7C') + rect(46, 92, 8, 12, '#BFE4E0') },
  { id: 'key', name: 'Seen it all', badge: 'lm-all', bg: '#1A1814', foil: '#F4E2A8', sky: ['#4A3C1C', '#14110A'], hi: '#FFFBE8',
    art: (c) => Array.from({ length: 24 }, (_, i) => at(50, 68, line(`M0-25V${i % 2 ? -29 : -33}`, c.foil, 0.9), i * 15)).join('') + path('M20 68Q50 40 80 68 50 96 20 68Z', c.hi) + dot(50, 68, 13.6, '#1F5F86') + at(50, 68, at(-50, -68, path(shapes.globeAfrica, '#7CC79A')), 0, 13.6 / 27) + `<circle cx="50" cy="68" r="13.6" fill="none" stroke="${c.bg}" stroke-width="1.2"/>` + dot(45, 62.6, 2.6, c.hi, 'opacity=".9"') + line('M20 68Q50 40 80 68 50 96 20 68Z', c.foil, 1.4) },

  // ---- Games and friends ----
  { id: 'eagle', name: 'First victory', badge: 'first-win', bg: '#241A44', foil: '#F2D48A', sky: ['#5B45B0', '#241A54'], hi: '#FFF6D8',
    art: (c) => Array.from({ length: 12 }, (_, i) => at(50, 76, path('M-2.6-20L0-52 2.6-20Z', c.hi, 'opacity=".1"'), i * 30)).join('') + path('M37 32H48L54 58 44 62Z', '#E2583A') + path('M63 32H52L46 58 56 62Z', '#F0785A') + Array.from({ length: 16 }, (_, i) => at(50, 76, path('M-3-17L0-21 3-17Z', c.foil), i * 22.5)).join('') + dot(50, 76, 18, c.foil) + `<circle cx="50" cy="76" r="14.6" fill="none" stroke="#A97E2C" stroke-width=".9"/>` + text('1', 50, 84.6, 24, '#5A3E0C') + star(29, 54, 2.6, c.hi) + star(72, 52, 2, c.hi) + star(75, 90, 2.4, c.hi) },
  { id: 'trophy', name: 'Champion', badge: 'champ', bg: '#332A0A', foil: '#F0D78C', sky: ['#8A6A14', '#2C2206'], hi: '#FFFBE4',
    art: (c) => laurel(50, 67, 25, '#C9A94C') + at(50, 68, path('M-11-18H11V-9C11 0 6 5 0 6-6 5-11 0-11-9Z', c.foil) + line('M-11-15H-17Q-17-3-8-2M11-15H17Q17-3 8-2', c.foil, 1.7) + rect(-1.8, 5, 3.6, 7, c.foil) + path('M-7 12H7L8.4 17H-8.4Z', c.foil) + path('M-8-16H-4.6V-8Q-4.6-2-2 2-8-1-8-9Z', c.hi, 'opacity=".7"') + text('10', 1.4, -4.6, 9, '#5A430C')) + star(50, 42, 3.4, c.hi) },
  { id: 'ember', name: 'On fire', badge: 'streak', bg: '#461408', foil: '#F2A35C', sky: ['#7A220C', '#1F0804'], hi: '#FFF1C4',
    art: (c) => flame(28, 95, 0.92, '#D9481E', '#F48A2C', '#FFD766') + flame(72, 95, 0.92, '#D9481E', '#F48A2C', '#FFD766') + flame(50, 97, 1.62, '#E8501E', '#F99A30', '#FFE48A') + text('3', 50, 94, 11, '#8A2408') + [[32, 56], [66, 50], [72, 62], [26, 66], [45, 42], [59, 42]].map(([x, y], i) => dot(x, y, 0.6 + (i % 3) * 0.3, '#FFB347')).join('') },
  { id: 'banner', name: 'Flag master', badge: 'flag-master', bg: '#3A1830', foil: '#F2C9D8', sky: ['#5AA6D8', '#D6ECF4'], hi: '#FFFFFF',
    art: (c) => { const flag = (a: string, b: string, d: string) => line('M0 0V-52', '#4A2A1C', 1.5) + dot(0, -53, 1.5, '#F0C04C') + [a, b, d].map((f, i) => path(`M.8 ${-51 + i * 7}Q9 ${-55 + i * 7} 16 ${-51 + i * 7}T31 ${-51 + i * 7}V${-44 + i * 7}Q23 ${-40 + i * 7} 16 ${-44 + i * 7}T.8 ${-44 + i * 7}Z`, f)).join(''); return cloud(70, 48, 0.9, c.hi) + cloud(28, 62, 0.8, c.hi) + at(47, 103, `<g transform="scale(-1 1)">${flag('#2E9E6B', '#FFFFFF', '#E2583A')}</g>`, -14, 0.8) + at(53, 103, flag('#F2C14E', '#3D6FD0', '#C23B5E'), 20, 0.8) + at(50, 103, flag('#3A2C78', '#FFFFFF', '#F0785A'), 0, 1.16) + path('M15 104V98Q50 92 85 98V104Z', '#4F8F5E'); } },
  { id: 'week', name: 'Regular', badge: 'daily-week', bg: '#1A2438', foil: '#C9D6F2', sky: ['#3C5CA8', '#162040'], hi: '#FFFFFF',
    art: (c) => { const spots = [[30, 50], [50, 50], [70, 50], [70, 69], [50, 69], [30, 69], [50, 88]]; return line('M30 50H70V69H30M50 69V88', c.foil, 1.6, 'opacity=".5"') + spots.map(([x, y], i) => (i === 6 ? flame(x, y + 9.5, 0.68, '#E8501E', '#F99A30', '#FFE48A') : dot(x, y, 7, '#4CC38A', `stroke="${c.hi}" stroke-width="1"`) + line(`M${x - 3} ${y + 0.2}L${x - 0.8} ${y + 2.5} ${x + 3.2} ${y - 2.4}`, c.hi, 1.7))).join('') + text('7 DAYS', 50, 102, 4.4, c.hi, 'letter-spacing=".6"'); } },
  { id: 'circle', name: 'Social', badge: 'social', bg: '#18243C', foil: '#D7E2F2', sky: ['#F29A8A', '#FBE0B8'], hi: '#FFFFFF',
    art: (c) => { const person = (shirt: string, skin: string, hair: string) => path('M-10 20V12Q-10 3 0 3T10 12V20Z', shirt) + rect(-2.4, -1, 4.8, 6, skin) + dot(0, -5, 6.2, skin) + path('M-6.6-4.6Q-7.4-12.6 0-12.6T6.6-4.6Q4.6-8.6 0-8.4-4.6-8.6-6.6-4.6Z', hair) + line('M-2.4-3Q0-1 2.4-3', '#5A2E20', 0.7); return sun(50, 56, 14, '#FFF3D0') + at(31, 84, person('#4FAE8C', '#C98E68', '#2A1C18'), 0, 1.12) + at(69, 84, person('#7B6BD6', '#8C5A3C', '#1C1210'), 0, 1.12) + at(50, 86, person('#E2583A', '#F0C3A0', '#6A3A1E'), 0, 1.3) + path('M50 51C46 48 44.6 46.4 44.6 44.4A2.8 2.8 0 0 1 50 43.4 2.8 2.8 0 0 1 55.4 44.4C55.4 46.4 54 48 50 51Z', '#E2452F'); } },

  // ---- Gold ----
  { ...GOLD, id: 'crown', name: 'Seventy-five', badge: 'seventy', bg: '#E6C15A', sky: ['#5A3F10', '#2A1C08'],
    art: (c) => Array.from({ length: 20 }, (_, i) => at(50, 62, path('M-1.3-22L0-46 1.3-22Z', c.hi, 'opacity=".16"'), i * 18)).join('') + path('M29 72L25 47 38.5 58 50 39 61.5 58 75 47 71 72Z', '#F4CC5C') + path('M50 39L61.5 58 75 47 71 72H50Z', '#D9A638') + rect(28.6, 72, 42.8, 6.4, '#F9DD86', 'rx="1"') + dot(25, 46, 2.4, c.hi) + dot(50, 38, 2.8, c.hi) + dot(75, 46, 2.4, c.hi) + path('M50 72.6l2.8 2.6-2.8 2.6-2.8-2.6Z', '#C23B2A') + dot(38, 75.2, 1.4, '#3D7FC0') + dot(62, 75.2, 1.4, '#3D7FC0') + text('75', 50, 97, 17, c.hi) },
  { ...GOLD, id: 'union', name: 'All fifty', badge: 'states-50', bg: '#E4B23C', sky: ['#22345E', '#0F1830'],
    art: (c) => night('#FFFFFF', 14, 46) + usa((i) => ['#F4CC5C', '#E8B444', '#F9DD86', '#D9A638'][(i * 7) % 4], '#22345E') + at(12, -4, shapes.alaska.map((d) => path(d, '#F4CC5C')).join('')) + at(13, -5, shapes.hawaii.map((d) => path(d, '#F9DD86')).join('')) + text('50', 64, 100, 12, c.hi) + star(50, 42, 4.4, c.hi) + star(40, 43.5, 2.4, c.hi) + star(60, 43.5, 2.4, c.hi) },
  { ...GOLD, id: 'metro', name: 'Metropolis', badge: 'city-25', bg: '#B8892E', sky: ['#F7E9C8', '#EBD29A'],
    art: (c) => { const stop = (x: number, y: number) => dot(x, y, 1.9, '#FFFFFF', `stroke="${c.foil}" stroke-width="1"`); return line('M14 54H34L50 70H86', '#D9402E', 2.6) + line('M34 30V50L62 78V106', '#2F6FC0', 2.6) + line('M70 30V58L50 78 34 94V106', '#2E9E6B', 2.6) + line('M14 86H42L58 62 86 46', '#F09A2C', 2.6) + [[24, 54], [34, 54], [66, 70], [77, 70], [34, 42], [62, 86], [62, 96], [70, 44], [34, 94], [24, 86], [74, 52.8]].map(([x, y]) => stop(x, y)).join('') + dot(50, 72, 7.4, c.foil) + text('25', 50, 75.2, 8.6, c.hi); } },
  { ...GOLD, id: 'gem', name: 'Bucket-list legend', badge: 'lm-25', bg: '#C9962D', sky: ['#2E6A86', '#123040'],
    art: (c) => night('#FFFFFF', 16, 54) + eiffel(41, 76, 0.66, '#F4CC5C') + pyramid(60, 76, 24, 17, '#F9DD86', '#D9A638') + pin(50, 66, 1.25, '#E2583A', '#FFFFFF') + bigBen(31, 78, 0.46, '#F9DD86', '#2A1C08') + star(66, 50, 3.4, c.hi) + star(54, 42, 2.4, c.hi) + star(33, 47, 2.2, c.hi)
      + `<path d="M29 76Q50 52 71 76" fill="none" stroke="#FFFFFF" stroke-width="1" opacity=".55"/>` + path('M28 74H72L67 101H33Z', '#D9DEE6') + path('M52 74H72L67 101H52Z', '#B4BCC8') + `<ellipse cx="50" cy="74" rx="22" ry="3" fill="#EEF2F6"/>` + path('M37 80H63L61 94H39Z', c.foil) + text('25', 50, 91, 11, c.hi) },
  { ...GOLD, id: 'corners', name: 'Five corners', badge: 'lm-regions', bg: '#C9A24A', sky: ['#1F5C6E', '#0E2A34'],
    art: (c) => { const p = Array.from({ length: 5 }, (_, i) => { const a = ((-90 + i * 72) * Math.PI) / 180; return [n(50 + Math.cos(a) * 24), n(71 + Math.sin(a) * 24)]; }); return path(`M${p.map((q) => q.join(' ')).join('L')}Z`, 'none', `stroke="${c.hi}" stroke-width="1" stroke-dasharray="2 1.5"`) + planet(50, 71, 14, '#F4CC5C', '#2F7F92', c.hi, shapes.globeAmericas) + p.map(([x, y], i) => pin(x, y + 3, 1, ['#E2583A', '#F2C14E', '#4FAE8C', '#5AA9E6', '#EE82A8'][i], '#FFFFFF')).join(''); } },
  { ...GOLD, id: 'veteran', name: 'Veteran', badge: 'veteran', bg: '#D7B15A', sky: ['#5E1F1A', '#260A08'],
    art: (c) => path('M50 40L73 47V67Q73 86 50 98 27 86 27 67V47Z', '#F4CC5C') + path('M50 40L73 47V67Q73 86 50 98Z', '#D9A638') + path('M50 45L68.6 50.6V67Q68.6 82.6 50 92.6 31.4 82.6 31.4 67V50.6Z', '#7A241C') + text('25', 50, 67, 15, c.hi) + line('M39 72L50 78 61 72M39 78L50 84 61 78', '#F9DD86', 2) + [38, 46, 54, 62].map((x) => star(x, 53, 1.9, '#F9DD86')).join('') },
  { ...GOLD, id: 'blaze', name: 'Unbroken', badge: 'blaze', bg: '#E8C56B', sky: ['#4A1206', '#1C0602'],
    art: (c) => Array.from({ length: 16 }, (_, i) => at(50, 68, `<rect x="-5.4" y="-31.6" width="10.8" height="5.6" rx="2.8" fill="none" stroke="${i % 2 ? '#F9DD86' : '#D9A638'}" stroke-width="1.6"/>`, i * 22.5)).join('') + flame(50, 89, 1.45, '#E8501E', '#F99A30', '#FFE48A') + text('20', 50, 86.4, 8.6, '#7A2408') + [[36, 60], [63, 56], [41, 50]].map(([x, y]) => dot(x, y, 0.8, c.hi)).join('') },
];

const ORDER = ['globe', 'compass', 'plane', 'mountain', 'wave', 'sun', 'crescent'];
/** Same place for a cover that no longer exists: the first free one. */
export const coverById = (id?: string) => COVERS.find((c) => c.id === id) ?? COVERS.find((c) => c.id === ORDER[0])!;

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The whole cover as SVG content, for `viewBox="0 0 100 140"`. `id` keeps its gradients apart from other covers on screen. */
export function drawCover(c: Cover, holder: string, id: string) {
  const title = c.name.toUpperCase();
  const small = Math.min(5.4, 92 / title.length);
  return `<defs>
<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky[0]}"/><stop offset="1" stop-color="${c.sky[1]}"/></linearGradient>
<linearGradient id="${id}l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${c.gold ? 0.4 : 0.2}"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${c.gold ? 0.16 : 0.34}"/></linearGradient>
<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3C4"/><stop offset=".32" stop-color="${c.bg}"/><stop offset=".52" stop-color="#FFF6D0"/><stop offset=".76" stop-color="#9C7220"/><stop offset="1" stop-color="${c.bg}"/></linearGradient>
<clipPath id="${id}w"><rect x="17" y="32" width="66" height="72" rx="22"/></clipPath></defs>`
    + rect(0, 0, 100, 140, c.gold ? `url(#${id}g)` : c.bg) + rect(0, 0, 100, 140, `url(#${id}l)`) + rect(0, 0, 4.6, 140, '#000', 'opacity=".22"')
    + `<rect x="8" y="6" width="85" height="128" rx="3" fill="none" stroke="${c.foil}" stroke-width=".7"/>`
    + text('PASSPORT', 51.4, 19.6, 7, c.foil, 'letter-spacing="2.8"') + text('SAFARPOLIS', 50.8, 26.2, 3.3, c.foil, 'letter-spacing="1.6"')
    + `<g clip-path="url(#${id}w)">${rect(15, 30, 70, 76, `url(#${id}s)`)}${c.art(c)}<path d="M17 66V54Q17 32 39 32H56Q30 40 24 66Z" fill="#fff" opacity=".1"/></g>`
    + `<rect x="17" y="32" width="66" height="72" rx="22" fill="none" stroke="${c.foil}" stroke-width="1.8"/><rect x="14.6" y="29.6" width="70.8" height="76.8" rx="24" fill="none" stroke="${c.foil}" stroke-width=".5" opacity=".7"/>`
    + text(title, 50.2, 115.6, n(small), c.foil, 'letter-spacing=".5"')
    + text(escape(holder.toUpperCase().slice(0, 18)), 50, 122.6, 3.9, c.foil, 'letter-spacing=".7" opacity=".85"')
    + `<rect x="44" y="126" width="12" height="4" rx=".8" fill="none" stroke="${c.foil}" stroke-width=".55"/>` + dot(50, 128, 1, c.foil) + line('M44 128H48.4M51.6 128H56', c.foil, 0.5);
}

export function makeCover(React: typeof ReactTypes) {
  return function PassportCover({ cover, name, width = 220 }: { cover: Cover; name: string; width?: number }) {
    const id = `cover${React.useId().replace(/\W/g, '')}`;
    const html = React.useMemo(() => ({ __html: drawCover(cover, name, id) }), [cover, name, id]);
    return (
      <svg width={width} height={width * 1.4} viewBox="0 0 100 140" role="img" aria-label={`${cover.name} passport cover`}
        style={{ borderRadius: width * 0.045, boxShadow: '0 16px 36px rgba(0,0,0,.5)', display: 'block', background: cover.bg }} dangerouslySetInnerHTML={html} />
    );
  };
}
