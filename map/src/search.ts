/** City search. The list is split by the first two letters, so typing only downloads what it needs. */
export interface City { name: string; key: string; lon: number; lat: number; people: number; state?: string }

const SPELL: Record<string, string> = { ø: 'o', ł: 'l', đ: 'd', ß: 'ss', æ: 'ae', ı: 'i', ð: 'd', þ: 'th', œ: 'oe', ə: 'a' };
export const plain = (s: string) => s.toLowerCase().replace(/[øłđßæıðþœə]/g, (c) => SPELL[c]).normalize('NFKD').replace(/[^a-z0-9]/g, '');

const lists = new Map<string, Promise<(City & { plain: string })[]>>();

export async function findCities(query: string, base: string, limit: number): Promise<City[]> {
  const q = plain(query);
  if (q.length < 2) return [];
  const part = q.slice(0, 2);
  if (!lists.has(part)) {
    lists.set(part, fetch(`${base}search/${part}.json`).then(async (r) => {
      if (r.status === 404) return [];
      if (!r.ok) throw new Error(`City list ${part}: ${r.status}`);
      const rows: [string, string, number, number, number, string?][] = await r.json();
      return rows.map(([name, key, lon, lat, people, state]) => ({ name, key, lon, lat, people, state, plain: plain(name) }));
    }));
    lists.get(part)!.catch(() => lists.delete(part)); // try again on the next key press
  }
  // The list is already in order of size, so an exact name only has to move ahead of longer ones.
  const hits = (await lists.get(part)!).filter((c) => c.plain.startsWith(q));
  const exact = hits.filter((c) => c.plain === q);
  return [...hits.slice(0, 1), ...exact, ...hits].filter((c, i, all) => all.indexOf(c) === i).slice(0, limit);
}
