/** The numbers on the stats page: what was new in which year, and how far you flew, from city to city. */
import type * as ReactTypes from 'react';
import { BASE } from './files';
import { homeOf, readPlan, whoIs } from './plan';
import { isPlanned, stopAt, stopsOf, visitsOf, type Stop, type Trip } from './trips';
import world from './world.json';

interface State {
  user?: { handle?: string } | null;
  profile?: { home?: string; homeAdded?: string };
  visited: string[];
  visitedAt?: Record<string, number>;
  stampOrder?: string[];
  trips?: Record<string, Trip[]>;
}
type Known = Parameters<typeof stopAt>[2];
const middle = world.places as unknown as Record<string, [name: string, lon: number, lat: number, ...rest: unknown[]]>;

/**
 * The year you first went to a country, if you ever told the app.
 * A date from a trip is saved as the exact start of a day. Any other time is only the moment you tapped Traveled, which says nothing about when you were there.
 */
export function firstYear(state: State, code: string): number | undefined {
  const months = (state.trips?.[code] ?? []).filter((t) => t.month && !isPlanned(t)).map((t) => t.month).sort();
  if (months[0]) return Number(months[0].slice(0, 4));
  const at = state.visitedAt?.[code];
  return at && at % 900000 === 0 && at <= Date.now() ? new Date(at).getFullYear() : undefined;
}
const homeKey = (state: State) => homeOf(state, readPlan(whoIs(state)))?.key;
/** Home is where you live, so it is never a new country. */
export const newIn = (state: State, year: number) => { const home = homeKey(state); return state.visited.filter((c) => c !== home && firstYear(state, c) === year); };

const RAD = Math.PI / 180;
const spot = (s: Stop) => ({ lon: s.lon ?? middle[s.key]?.[1] ?? 0, lat: s.lat ?? middle[s.key]?.[2] ?? 0 });
export function kmBetween(from: Stop, to: Stop) {
  const a = spot(from), b = spot(to);
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface Miles { dist: number; yearKm: Record<number, number>; far: { stop: Stop; km: number } | null; home: Stop | null; back: boolean }
/** The same route as the replay before you change its order: from home, through every trip by date. */
export async function milesOf(state: State, known: Known): Promise<Miles> {
  const plan = readPlan(whoIs(state)), place = homeOf(state, plan);
  const home = place && (await stopAt(place, '', known, BASE) ?? { key: place.key, month: '' });
  // A country can have its first date without a trip, such as one from an older version. It counts on that date too.
  const visits = visitsOf(state).map((v) => (v.month || state.trips?.[v.key]?.length || !firstYear(state, v.key) ? v : { ...v, month: new Date(state.visitedAt![v.key]).toISOString().slice(0, 7) }))
    .sort((a, b) => a.month.localeCompare(b.month));
  const stops = await stopsOf(visits, home, { takeoff: true, back: plan.back, most: Infinity }, known, BASE);
  const yearKm: Record<number, number> = {};
  let dist = 0, year = 0;
  for (let i = 1; i < stops.length; i++) {
    const km = kmBetween(stops[i - 1], stops[i]);
    dist += km;
    year = Number(stops[i].month.slice(0, 4)) || (stops[i].home ? year : 0);
    if (year) yearKm[year] = (yearKm[year] ?? 0) + km;
  }
  const far = stops.slice(1).filter((s) => !s.home).map((stop) => ({ stop, km: kmBetween(stops[0], stop) })).sort((a, b) => b.km - a.km)[0] ?? null;
  return { dist, yearKm, far, home, back: plan.back };
}

interface Deps {
  React: typeof ReactTypes;
  useStore(): State;
  knownCities: Known;
  nameOf(key: string): string;
  continentOf(key: string): string | undefined;
  continents: string[];
}
export function makeTravels({ React, useStore, knownCities, nameOf, continentOf, continents }: Deps) {
  const { useEffect, useMemo, useState } = React;
  const placeOf = (s: Stop) => s.city ?? nameOf(s.key);
  return function useTravels() {
    const state = useStore();
    const [miles, setMiles] = useState<Miles | null>(null);
    useEffect(() => {
      let old = false;
      milesOf(state, knownCities).then((m) => { if (!old) setMiles(m); }).catch((error) => console.error('The distance could not be measured', error));
      return () => { old = true; };
    }, [state.visited, state.trips, state.stampOrder, state.profile?.home]);
    const counted = useMemo(() => {
      const byCont = Object.fromEntries(continents.map((c) => [c, 0])), years: Record<number, string[]> = {}, undated: string[] = [], home = homeKey(state);
      for (const code of state.visited) {
        const land = continentOf(code);
        if (land && land in byCont) byCont[land]++;
        if (code === home) continue;
        const year = firstYear(state, code);
        year ? (years[year] ??= []).push(code) : undated.push(code);
      }
      return { byCont, years, undated: undated.length, top: Object.entries(byCont).sort((a, b) => b[1] - a[1])[0] };
    }, [state.visited, state.visitedAt, state.trips, state.profile?.home]);
    const unit = (u: string) => (u === 'mi' ? 'Miles' : 'Kilometers');
    return {
      ...counted, ready: !!miles, dist: miles?.dist ?? 0, yearKm: miles?.yearKm ?? {},
      far: miles?.far ? { d: miles.far.km, name: placeOf(miles.far.stop) } : null,
      note: (u: string) => `${unit(u)} go from city to city, trip by trip${miles?.home ? `, starting at home in ${placeOf(miles.home)}${miles.back ? ' and flying home after each trip' : ''}` : ''}.`
        + (counted.undated ? ` ${counted.undated} ${counted.undated === 1 ? 'country has' : 'countries have'} no trip date yet, so ${counted.undated === 1 ? 'it is' : 'they are'} not in the years.` : ''),
    };
  };
}
