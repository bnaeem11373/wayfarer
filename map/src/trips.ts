/** Turns the trips saved in the app into places on the map, and into a route for the replay. */
import { onlyHome } from './home';
import { findCities, plain } from './search';

export interface Trip { cities: string[]; month: string; nights: number | null; rating: number; notes: string; /** Confirmed, for a trip that is still to come. */ booked?: boolean }
export interface Spot { name: string; key: string; lon: number; lat: number; planned: boolean }
/** A country, or a city or state inside it. Without lon and lat it still has to be looked up. */
export interface Place { key: string; city?: string; lon?: number; lat?: number }
/** One landing of the replay. Without lon and lat it is the middle of the country. */
export interface Stop extends Place { month: string; home?: boolean }

export const isPlace = (x: any): x is Place => typeof x?.key === 'string' && ['string', 'undefined'].includes(typeof x.city) && ['number', 'undefined'].includes(typeof x.lon) && typeof x.lon === typeof x.lat;
/** Two places can share a name, such as Portland, but then they are far apart. */
export const samePlace = (a: Place, b: Place) => a.key === b.key && plain(a.city ?? '') === plain(b.city ?? '')
  && (a.lon == null || b.lon == null || Math.abs(a.lon - b.lon) + Math.abs(a.lat! - b.lat!) < 1);

export const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
export const isPlanned = (trip: Trip) => trip.month > thisMonth();
export const monthName = (month: string, style: 'short' | 'long' = 'short') => {
  const [y, m] = month.split('-').map(Number);
  return y && m ? new Date(y, m - 1, 15).toLocaleDateString('en-US', { month: style, year: 'numeric' }) : '';
};
export const hasCity = (trip: Trip, name: string) => trip.cities.some((c) => plain(c) === plain(name));

type Known = (key: string) => { name: string; lat: number; lon: number }[];
type At = { lon: number; lat: number } | null;
const seen = new Map<string, Promise<At>>();

/** Where a city typed into a trip is. "Austin, TX" works too. */
function locate(text: string, key: string, known: Known, base: string): Promise<At> {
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

interface Travels { visited: string[]; stampOrder?: string[]; trips?: Record<string, Trip[]>; visitedAt?: Record<string, number>; profile?: { homeAdded?: string } }

/** One line of the route: a trip, or a country without trip details. */
export interface Visit { id: string; key: string; month: string; places: Place[]; extra?: boolean }

/** Places without a date come first, in passport order. Then every dated trip, oldest first. Planned trips stay out, and so does home when it is only there because you live there. */
export function visitsOf(state: Travels): Visit[] {
  const order = [...new Set([...(state.stampOrder ?? []), ...[...state.visited].reverse()])].filter((k) => state.visited.includes(k) && !onlyHome(state, k));
  const visits = order.flatMap((key) => {
    const past = (state.trips?.[key] ?? []).filter((t) => !isPlanned(t));
    return past.length ? past.map((t) => ({ key, month: t.month, places: t.cities.map((city): Place => ({ key, city })) })) : [{ key, month: '', places: [] as Place[] }];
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

/** Looks up where a city is. Null when nobody knows it. */
export async function stopAt(place: Place, month: string, known: Known, base: string): Promise<Stop | null> {
  if (!place.city || place.lon != null) return { ...place, month };
  const at = await locate(place.city, place.key, known, base).catch(() => null);
  return at && { ...place, ...at, month };
}

/** `takeoff` starts the route at home, `back` flies home again after every trip, `most` is how many stops a film can hold. */
export async function stopsOf(visits: Visit[], home: Stop | null, { takeoff, back, most = 70 }: { takeoff: boolean; back: boolean; most?: number }, known: Known, base: string): Promise<Stop[]> {
  const found = await Promise.all(visits.map(async ({ key, month, places }): Promise<Stop[]> => {
    // Your own country without any city is simply being home.
    if (home?.city && key === home.key && !places.length) return [home];
    const real = (await Promise.all(places.map((p) => stopAt(p, month, known, base)))).filter((s) => s !== null);
    return real.length ? real : [{ key, month }];
  }));
  // A long history keeps one stop per trip, so the film stays short enough to watch.
  const trips = found.flat().length > most ? found.map((list) => list.slice(0, 1)) : found;
  // When home is a whole country, a trip inside it needs no extra flight home.
  const isHome = (s?: Stop) => !!home && !!s && (home.city ? samePlace(s, home) : s.key === home.key);
  const stops = trips.flatMap((list, i) => (home && back && !isHome(list[list.length - 1]) && !isHome(trips[i + 1]?.[0]) ? [...list, home] : list));
  if (home && takeoff) stops.unshift(home);
  return stops.map((s) => (home && samePlace(s, home) && !(s.month && !home.city) ? { ...s, home: true } : s))
    .filter((s, i, all) => i === 0 || !samePlace(s, all[i - 1]));
}
