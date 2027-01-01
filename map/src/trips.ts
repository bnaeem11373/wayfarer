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

/** Places without a date come first, in passport order. Then every dated trip, oldest first. Planned trips stay out. */
export async function routeOf(state: Travels, home: string, known: Known, base: string): Promise<Stop[]> {
  const order = [...new Set([...(state.stampOrder ?? []), ...[...state.visited].reverse()])].filter((k) => state.visited.includes(k));
  const trips = order.flatMap((key) => {
    const past = (state.trips?.[key] ?? []).filter((t) => !isPlanned(t));
    return (past.length ? past : [{ month: '', cities: [] as string[] }]).map((t) => ({ key, month: t.month, cities: t.cities }));
  });
  trips.sort((a, b) => a.month.localeCompare(b.month));
  const stops: Stop[] = home ? [{ key: home, month: '' }] : [];
  for (const { key, month, cities } of trips) {
    const spots = (await Promise.all(cities.map(async (city) => ({ city, at: await locate(city, key, known, base).catch(() => null) })))).filter((s) => s.at);
    if (spots.length) for (const s of spots) stops.push({ key, month, city: s.city, ...s.at! });
    else stops.push({ key, month });
  }
  // A long history keeps one stop per trip, so the film stays short enough to watch.
  const short = stops.length > 70 ? stops.filter((s, i) => i === 0 || s.key !== stops[i - 1].key || s.month !== stops[i - 1].month) : stops;
  return short.filter((s, i) => i === 0 || s.key !== short[i - 1].key || s.city !== short[i - 1].city);
}
