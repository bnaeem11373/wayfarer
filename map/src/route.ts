/** The shortest way past a list of places, and the quick picks of the replay. */
import type { Visit } from './trips';
import world from './world.json';

export type At = [lon: number, lat: number];
const RAD = Math.PI / 180;
const places = world.places as unknown as Record<string, [name: string, lon: number, lat: number, ...rest: unknown[]]>;
export const middleOf = (key: string): At | null => (places[key] ? [places[key][1], places[key][2]] : null);

/** How far apart, as a part of the globe's radius. */
const apart = (a: At, b: At) => {
  const h = Math.sin((b[1] - a[1]) * RAD / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin((b[0] - a[0]) * RAD / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(h)));
};
export const lengthOf = (route: At[], start: At | null) => route.reduce((sum, at, i) => sum + (i ? apart(route[i - 1], at) : start ? apart(start, at) : 0), 0);

/** The numbers of the places, in the order that flies the least. It may end anywhere. Short lists come out the shortest, long ones close to it. */
export function shortest(points: At[], start: At | null): number[] {
  const n = points.length;
  if (n < 2) return points.map((_, i) => i);
  const far = points.map((a) => points.map((b) => apart(a, b))), from = points.map((p) => (start ? apart(start, p) : 0));
  const step = (a: number, b: number) => (a < 0 ? from[b] : b < 0 ? 0 : far[a][b]); // -1 is before the first, or after the last
  const total = (way: number[]) => way.reduce((sum, p, i) => sum + step(i ? way[i - 1] : -1, p), 0);
  const near = (way: number[]) => {
    const left = new Set(points.keys());
    way.forEach((p) => left.delete(p));
    while (left.size) {
      const at = way.length ? way[way.length - 1] : -1;
      let best = -1;
      for (const p of left) if (best < 0 || step(at, p) < step(at, best)) best = p;
      way.push(best); left.delete(best);
    }
    return way;
  };
  const improve = (way: number[]) => {
    for (let better = true; better;) {
      better = false;
      // Fly a part the other way around.
      for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) {
        const before = i ? way[i - 1] : -1, after = j < n - 1 ? way[j + 1] : -1;
        const old = step(before, way[i]) + (after < 0 ? 0 : step(way[j], after)), now = step(before, way[j]) + (after < 0 ? 0 : step(way[i], after));
        if (now < old - 1e-9) { way.splice(i, j - i + 1, ...way.slice(i, j + 1).reverse()); better = true; }
      }
      // Put one, two or three places somewhere else.
      for (let size = 1; size <= 3; size++) for (let i = 0; i + size <= n; i++) {
        const part = way.slice(i, i + size), rest = [...way.slice(0, i), ...way.slice(i + size)];
        let best = total(way) - 1e-9, next: number[] | null = null;
        for (let k = 0; k <= rest.length; k++) {
          if (k === i) continue;
          const before = k ? rest[k - 1] : -1, after = k < rest.length ? rest[k] : -1;
          const gap = after < 0 ? 0 : step(before, after), base = total(rest) - gap + step(before, part[0]) + (after < 0 ? 0 : step(part[size - 1], after));
          let inside = 0;
          for (let x = 1; x < size; x++) inside += step(part[x - 1], part[x]);
          if (base + inside < best) { best = base + inside; next = [...rest.slice(0, k), ...part, ...rest.slice(k)]; }
        }
        if (next) { way = next; better = true; }
      }
    }
    return way;
  };
  // From home there is one place to begin. Without home, try several.
  const starts = start ? [near([]), [...points.keys()]] : [...points.keys()].slice(0, 12).map((p) => near([p]));
  return starts.map(improve).reduce((a, b) => (total(b) < total(a) - 1e-9 ? b : a));
}

export interface Pick { label: string; ids: string[] }
/** One tap to choose what is in the video. Only what someone has gets a button. */
export function quickPicks(visits: Visit[], continentOf: (key: string) => string, year: number): Pick[] {
  const picks: Pick[] = [{ label: 'Everything', ids: visits.map((v) => v.id) }];
  const add = (label: string, test: (v: Visit) => boolean) => {
    const ids = visits.filter(test).map((v) => v.id);
    if (ids.length && ids.length < visits.length) picks.push({ label, ids });
  };
  const months = visits.map((v) => v.month).filter(Boolean).sort(), last = months[months.length - 1];
  // A trip through several countries has the same month in each of them.
  if (last) add('Last trip', (v) => v.month === last);
  for (const y of [...new Set(months.map((m) => m.slice(0, 4)))].reverse().slice(0, 2)) add(+y === year ? 'This year' : y, (v) => v.month.startsWith(y));
  const count = new Map<string, number>();
  for (const v of visits) { const c = continentOf(v.key); if (c) count.set(c, (count.get(c) ?? 0) + 1); }
  for (const [c] of [...count].sort((a, b) => b[1] - a[1])) add(c, (v) => continentOf(v.key) === c);
  return picks;
}
