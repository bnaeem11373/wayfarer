/** Turns country shapes into clean border lines: each shared border is drawn once, apart from coastlines. */
import type { Feature, FeatureCollection, LineString, Position } from 'geojson';

export function ringsOf(geometry: any): Position[][] {
  if (geometry?.type === 'Polygon') return geometry.coordinates;
  if (geometry?.type === 'MultiPolygon') return geometry.coordinates.flat();
  return [];
}

const id = (p: Position) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`;
/** Edges that only exist because the world was cut at 180 degrees or at the south pole. */
const isCut = (a: Position, b: Position) =>
  (Math.abs(a[0]) > 179.9 && Math.abs(b[0]) > 179.9) || (a[1] < -84.5 && b[1] < -84.5) || Math.abs(a[0] - b[0]) > 180;

/** `alwaysBorder` shapes come from another source, so their edges never match a neighbor's. */
export function borderLines(features: Feature[], alwaysBorder: (f: Feature) => boolean): FeatureCollection<LineString> {
  const uses = new Map<string, number>();
  const edge = (a: Position, b: Position) => {
    const x = id(a), y = id(b);
    return x < y ? `${x}|${y}` : `${y}|${x}`;
  };
  const each = (fn: (a: Position, b: Position, f: Feature) => void, end?: () => void) => {
    for (const f of features)
      for (const ring of ringsOf(f.geometry)) {
        for (let i = 1; i < ring.length; i++) fn(ring[i - 1], ring[i], f);
        end?.();
      }
  };
  each((a, b) => { const k = edge(a, b); uses.set(k, (uses.get(k) ?? 0) + 1); });

  const out: Feature<LineString>[] = [];
  const drawn = new Set<string>();
  let line: Position[] = [];
  let kind = '';
  const flush = () => {
    if (line.length > 1) out.push({ type: 'Feature', properties: { kind }, geometry: { type: 'LineString', coordinates: line } });
    line = [];
  };
  each((a, b, f) => {
    const k = edge(a, b);
    if (isCut(a, b) || drawn.has(k)) return flush();
    drawn.add(k);
    const next = (uses.get(k) ?? 0) > 1 || alwaysBorder(f) ? 'border' : 'coast';
    if (next !== kind || !line.length) { flush(); kind = next; line = [a]; }
    line.push(b);
  }, flush);
  return { type: 'FeatureCollection', features: out };
}

export function lines(rings: Position[][]): FeatureCollection<LineString> {
  return { type: 'FeatureCollection', features: rings.map((coordinates) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } })) };
}
