import Highcharts from '../../lib/highcharts-setup';
import worldMap from '@highcharts/map-collection/custom/world.topo.json';
import { useEffect, useRef, useState } from 'react';
import { PALESTINE_FEATURE } from '../../lib/palestine';

let cache: any[] | null = null;
export const keyOf = (f: any): string => f?.properties?.['hc-key'] ?? f?.['hc-key'] ?? '';
export const nameOf = (f: any): string => f?.properties?.name ?? f?.name ?? '';
export function features(): any[] {
  if (!cache) cache = [...((Highcharts as any).geojson(worldMap) as any[]).filter(f => keyOf(f) && nameOf(f) && keyOf(f) !== 'ps'), PALESTINE_FEATURE];
  return cache;
}
let byKey: Map<string, any> | null = null;
export const featureByKey = (k: string) => {
  if (!byKey) byKey = new Map(features().map(f => [keyOf(f), f]));
  return byKey.get(k);
};

function polys(g: any): number[][][][] {
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  return [];
}
const centers = new Map<string, { lon: number; lat: number; area: number }>();
export function centerOf(k: string) {
  if (centers.has(k)) return centers.get(k)!;
  const f = featureByKey(k);
  // True area-weighted centroid of the largest landmass (so the US centers on the mainland, not Alaska)
  let best = { lon: 0, lat: 0, area: -1 }, total = 0;
  for (const p of polys(f?.geometry)) {
    const ring = p[0] || [];
    let A = 0, cx = 0, cy = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x0, y0] = ring[j], [x1, y1] = ring[i];
      const cr = x0 * y1 - x1 * y0; A += cr; cx += (x0 + x1) * cr; cy += (y0 + y1) * cr;
    }
    const a = Math.abs(A / 2); total += a;
    if (a > best.area && A !== 0) best = { lon: cx / (3 * A), lat: cy / (3 * A), area: a };
  }
  const r = { lon: best.lon, lat: best.lat, area: total };
  centers.set(k, r);
  return r;
}

export function km(a: { lon: number; lat: number }, b: { lon: number; lat: number }) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
export function direction(from: { lon: number; lat: number }, to: { lon: number; lat: number }) {
  const rad = Math.PI / 180;
  const y = Math.sin((to.lon - from.lon) * rad) * Math.cos(to.lat * rad);
  const x = Math.cos(from.lat * rad) * Math.sin(to.lat * rad) - Math.sin(from.lat * rad) * Math.cos(to.lat * rad) * Math.cos((to.lon - from.lon) * rad);
  const deg = (Math.atan2(y, x) / rad + 360) % 360;
  return { deg, label: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8] };
}

// Seeded shuffle so a game's question order is locked the moment it starts
export function shuffle<T>(arr: T[], seed: number): T[] {
  let s = seed >>> 0;
  const rnd = () => { s += 0x6d2b79f5; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Countdown that also ends the turn if the app is sent to the background (no looking answers up). */
export function useCountdown(sec: number, running: boolean, resetKey: string, onEnd: () => void) {
  const [left, setLeft] = useState(sec);
  const endRef = useRef(onEnd); endRef.current = onEnd;
  const fired = useRef(false);
  useEffect(() => { setLeft(sec); fired.current = false; }, [resetKey, sec]);
  useEffect(() => {
    if (!running) return;
    const end = () => { if (!fired.current) { fired.current = true; endRef.current(); } };
    const id = setInterval(() => setLeft(l => { if (l <= 1) { clearInterval(id); setTimeout(end, 0); return 0; } return l - 1; }), 1000);
    const vis = () => { if (document.hidden) end(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [running, resetKey]);
  return left;
}

export interface City { name: string; country: string; lat: number; lon: number }
export const CITIES: City[] = [
  ['Paris', 'France', 48.86, 2.35], ['Tokyo', 'Japan', 35.68, 139.69], ['Cairo', 'Egypt', 30.04, 31.24], ['Rio de Janeiro', 'Brazil', -22.91, -43.17],
  ['Sydney', 'Australia', -33.87, 151.21], ['New York', 'United States', 40.71, -74.0], ['Mexico City', 'Mexico', 19.43, -99.13], ['Moscow', 'Russia', 55.76, 37.62],
  ['Mumbai', 'India', 19.08, 72.88], ['Cape Town', 'South Africa', -33.92, 18.42], ['Buenos Aires', 'Argentina', -34.6, -58.38], ['Istanbul', 'Turkey', 41.01, 28.98],
  ['Bangkok', 'Thailand', 13.76, 100.5], ['Nairobi', 'Kenya', -1.29, 36.82], ['Reykjavik', 'Iceland', 64.15, -21.94], ['Lima', 'Peru', -12.05, -77.04],
  ['Toronto', 'Canada', 43.65, -79.38], ['Dubai', 'United Arab Emirates', 25.2, 55.27], ['Beijing', 'China', 39.9, 116.4], ['Lagos', 'Nigeria', 6.52, 3.38],
  ['Karachi', 'Pakistan', 24.86, 67.0], ['Lisbon', 'Portugal', 38.72, -9.14], ['Seoul', 'South Korea', 37.57, 126.98], ['Honolulu', 'United States', 21.31, -157.86],
  ['Anchorage', 'United States', 61.22, -149.9], ['Marrakech', 'Morocco', 31.63, -7.99], ['Jakarta', 'Indonesia', -6.21, 106.85], ['Auckland', 'New Zealand', -36.85, 174.76],
  ['Bogotá', 'Colombia', 4.71, -74.07], ['Oslo', 'Norway', 59.91, 10.75], ['Amman', 'Jordan', 31.95, 35.93], ['Gaza City', 'Palestine', 31.5, 34.47],
  ['Singapore', 'Singapore', 1.35, 103.82], ['Santiago', 'Chile', -33.45, -70.67], ['Havana', 'Cuba', 23.11, -82.37], ['Kathmandu', 'Nepal', 27.72, 85.32],
].map(([name, country, lat, lon]) => ({ name: name as string, country: country as string, lat: lat as number, lon: lon as number }));
