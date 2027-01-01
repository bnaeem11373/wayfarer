/** Turns the trips saved in the app into places on the map, and into a route for the replay. */
import { findCities, plain } from './search';

export interface Trip { cities: string[]; month: string; nights: number | null; rating: number; notes: string }
export interface Spot { name: string; key: string; lon: number; lat: number; planned: boolean }
/** One landing of the replay. Without lon and lat it is the middle of the country. */
export interface Stop { key: string; city?: string; lon?: number; lat?: number; month: string }

export const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const isPlanned = (trip: Trip) => trip.month > thisMonth();
export const monthName = (month: string, style: 'short' | 'long' = 'short') => {
  const [y, m] = month.split('-').map(Number);
  return y && m ? new Date(y, m - 1, 15).toLocaleDateString('en-US', { month: style, year: 'numeric' }) : '';
};
export const hasCity = (trip: Trip, name: string) => trip.cities.some((c) => plain(c) === plain(name));

type Known = (key: string) => { name: string; lat: number; lon: number }[];
type Place = { lon: number; lat: number } | null;
const seen = new Map<string, Promise<Place>>();

/** Where a city typed into a trip is. "Austin, TX" works too. */
function locate(text: string, key: string, known: Known, base: string): Promise<Place> {
  const id = `${key}|${text.trim().toLowerCase()}`;
  let spot = seen.get(id);
  if (!spot) {
    spot = (async () => {
      const [city, area = ''] = text.split(',').map((s) => s.trim());
      const name = plain(city);
      if (name.length < 2) return null;
      const inArea = area && key === 'us' ? area.toUpperCase() : '';
      const near = inArea ? undefined : known(key).find((c) => plain(c.name) === name);
      if (near) return { lon: near.lon, lat: near.lat };
      const hits = (await findCities(city, base, 2000)).filter((c) => c.key === key);
      const hit = hits.find((c) => c.plain === name && (!inArea || c.state === inArea))
        ?? hits.find((c) => c.plain === name) ?? hits.find((c) => c.plain === `${name}city`);
      return hit ? { lon: hit.lon, lat: hit.lat } : null;
    })();
    seen.set(id, spot);
    spot.catch(() => seen.delete(id)); // offline: try again next time
  }
  return spot;
}

export async function spotsOf(trips: Record<string, Trip[]>, known: Known, base: string): Promise<Spot[]> {
  const all = new Map<string, Spot>();
  await Promise.all(Object.entries(trips).flatMap(([key, list]) => (list ?? []).flatMap((trip) => (trip?.cities ?? []).map(async (name) => {
    const at = await locate(name, key, known, base).catch(() => null);
    if (!at) return;
    const id = `${key}|${plain(name)}`, planned = isPlanned(trip);
    // A city you have been to stays one, also when you plan to go back.
    if (!all.has(id) || !planned) all.set(id, { name, key, ...at, planned });
  }))));
  return [...all.values()];
}

interface Travels { visited: string[]; stampOrder?: string[]; trips?: Record<string, Trip[]> }

/** One line of the route: a trip, or a country without trip details. */
export interface Visit { id: string; key: string; month: string; cities: string[]; extra?: boolean }

/** Places without a date come first, in passport order. Then every dated trip, oldest first. Planned trips stay out. */
export function visitsOf(state: Travels): Visit[] {
  const order = [...new Set([...(state.stampOrder ?? []), ...[...state.visited].reverse()])].filter((k) => state.visited.includes(k));
  const visits = order.flatMap((key) => {
    const past = (state.trips?.[key] ?? []).filter((t) => !isPlanned(t));
    return past.length ? past.map((t) => ({ key, month: t.month, cities: t.cities })) : [{ key, month: '', cities: [] as string[] }];
  }).sort((a, b) => a.month.localeCompare(b.month));
  const times = new Map<string, number>();
  return visits.map((v) => {
    const id = `${v.key}|${v.month}`, n = (times.get(id) ?? 0) + 1;
    times.set(id, n);
    return { ...v, id: n > 1 ? `${id}|${n}` : id };
  });
}

/** The saved order, with anything new since then put right after the visit it follows by date. */
export function inOrder(visits: Visit[], saved: string[]): Visit[] {
  const byId = new Map(visits.map((v) => [v.id, v]));
  const ids = saved.filter((id) => byId.has(id));
  visits.forEach((v, i) => { if (!ids.includes(v.id)) ids.splice(i ? ids.indexOf(visits[i - 1].id) + 1 : 0, 0, v.id); });
  return ids.map((id) => byId.get(id)!);
}

/** `takeoff` starts the route at home, `back` flies home again after every trip. */
export async function stopsOf(visits: Visit[], home: string, { takeoff, back }: { takeoff: boolean; back: boolean }, known: Known, base: string): Promise<Stop[]> {
  const found = await Promise.all(visits.map(async ({ key, month, cities }): Promise<Stop[]> => {
    const spots = await Promise.all(cities.map(async (city) => ({ city, at: await locate(city, key, known, base).catch(() => null) })));
    const real = spots.flatMap(({ city, at }) => (at ? [{ key, month, city, ...at }] : []));
    return real.length ? real : [{ key, month }];
  }));
  // A long history keeps one stop per trip, so the film stays short enough to watch.
  const trips = found.flat().length > 70 ? found.map((list) => list.slice(0, 1)) : found;
  const stops = trips.flatMap((list, i) => {
    // A trip inside your own country, or one right before it, needs no extra flight home.
    const goHome = home && back && list[0].key !== home && trips[i + 1]?.[0].key !== home;
    return goHome ? [...list, { key: home, month: '' }] : list;
  });
  if (home && takeoff) stops.unshift({ key: home, month: '' });
  return stops.filter((s, i) => i === 0 || s.key !== stops[i - 1].key || s.city !== stops[i - 1].city);
}
