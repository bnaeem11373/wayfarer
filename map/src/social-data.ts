/** What the Social tab shows, worked out from your travels and your friends'. No screens here. */
import { isPlanned, thisMonth, type Trip } from './trips';

export interface Traveler {
  handle: string;
  /** The name to show: a nickname, or the name itself. */
  name: string;
  me: boolean;
  codes: string[];
  count: number;
  trips: Record<string, Trip[]>;
  visitedAt: Record<string, number>;
  photos: Record<string, string[]>;
  home?: string;
  avatar?: string | null;
  color?: string;
  cover?: string;
}
export const first = (name: string) => name.trim().split(/\s+/)[0];

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const list = (x: unknown): any[] => (Array.isArray(x) ? x : []);
const record = (x: any) => (x && typeof x === 'object' ? x : {});

/** You and your friends in one shape. Friends' data comes from their account, so nothing in it is taken for granted. */
export function travelersOf(state: any, nameOf: (friend: any) => string): Traveler[] {
  const shape = (p: any, more: Partial<Traveler>): Traveler => ({
    handle: p.handle ?? '', name: '', me: false, codes: list(p.countries), count: 0, trips: record(p.trips), visitedAt: record(p.visitedAt), photos: record(p.photos),
    home: p.home, avatar: p.avatar, color: p.color, cover: p.passportCover, ...more,
  });
  const me = shape({ ...state, ...state.profile }, { handle: state.user?.handle ?? 'you', name: 'You', me: true, codes: state.visited, count: state.visited.length });
  return [me, ...list(state.friends).map((f) => shape(f, { name: nameOf(f), count: f.visited ?? list(f.countries).length }))];
}

// ---- Podium ----
export interface Place { who: Traveler; count: number; rank: number }
/** The same number shares a place. */
export function rankingOf(all: Traveler[]): Place[] {
  const rows = [...all].sort((a, b) => b.count - a.count || Number(b.me) - Number(a.me) || a.name.localeCompare(b.name));
  return rows.map((who) => ({ who, count: who.count, rank: rows.findIndex((x) => x.count === who.count) + 1 }));
}
/** What it takes to get past the next one, or how far you are ahead. */
export function chaseOf(places: Place[]): { text: string; done: number; of: number } | null {
  const me = places.find((p) => p.who.me);
  if (!me || places.length < 2) return null;
  const countries = (n: number) => `${n} more ${n === 1 ? 'country' : 'countries'}`;
  const ahead = places.filter((p) => p.count > me.count).pop();
  if (ahead) return { text: `${countries(ahead.count - me.count + 1)} and you pass ${first(ahead.who.name)}`, done: me.count, of: ahead.count + 1 };
  const next = places.filter((p) => !p.who.me)[0], lead = me.count - next.count;
  return lead ? { text: `You are ${lead} ahead of ${first(next.who.name)}`, done: 1, of: 1 } : { text: `${countries(1)} and you pass ${first(next.who.name)}`, done: me.count, of: me.count + 1 };
}
const datedTrips = (p: Traveler) => Object.entries(p.trips).flatMap(([code, trips]) => list(trips).filter((t) => MONTH.test(t?.month ?? '')).map((t) => ({ code, month: t.month as string, booked: t.booked === true, maybe: t.booked === false, cities: list(t.cities).filter((c) => typeof c === 'string' && c.trim()) as string[] })));
/** Where someone went last, as far as they told the app. */
export const lastOf = (p: Traveler) => datedTrips(p).filter((t) => t.month <= thisMonth()).sort((a, b) => b.month.localeCompare(a.month))[0];

// ---- Departures ----
export interface Departure { id: string; who: Traveler; code: string; month: string; cities: string[]; /** Confirmed, and not just an idea. Says nothing once the month is over. */ booked: boolean; /** Said to be only a plan, also in the month itself. */ maybe: boolean }
export function departuresOf(all: Traveler[]): Departure[] {
  const rows = new Map<string, Departure>();
  for (const who of all) for (const { code, month, cities, booked, maybe } of datedTrips(who)) {
    const id = `${who.handle}:${code}:${month}`, row = rows.get(id) ?? { id, who, code, month, cities: [], booked, maybe };
    row.booked &&= booked; row.maybe &&= maybe;
    row.cities.push(...cities.filter((c) => !row.cities.includes(c)));
    rows.set(id, row);
  }
  return [...rows.values()].sort((a, b) => a.month.localeCompare(b.month) || Number(b.who.me) - Number(a.who.me) || a.who.name.localeCompare(b.who.name));
}
/** Trips of yours where friends are in the same country in the same month, soonest first. */
export function meetingsOf(rows: Departure[], now = thisMonth()) {
  return rows.filter((r) => r.who.me && r.month >= now).map((mine) => ({ mine, others: rows.filter((r) => !r.who.me && r.code === mine.code && r.month === mine.month) })).filter((m) => m.others.length);
}

// ---- Postcards ----
export type Card = { id: string; who: Traveler; at: number } & (
  | { kind: 'trip'; code: string; month: string; cities: string[]; photo?: string }
  | { kind: 'added'; codes: string[] }
  | { kind: 'plan'; code: string; month: string; cities: string[]; booked: boolean });
const middle = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 15).getTime();

/** One card for every dated trip, and one for the countries someone added in a day without saying when they were there. */
export function cardsOf(all: Traveler[], now = Date.now()): Card[] {
  const cards: Card[] = [];
  for (const { id, who, code, month, cities, booked, maybe } of departuresOf(all)) {
    const planned = isPlanned({ month } as Trip) || (maybe && month === thisMonth());
    if (planned) { if (!who.me) cards.push({ kind: 'plan', id: `plan:${id}`, who, code, month, cities, booked, at: middle(month) }); continue; }
    const photo = list(who.photos[code]).find((x) => typeof x === 'string' && x);
    cards.push({ kind: 'trip', id: `${code}:${month}`, who, code, month, cities, photo, at: Math.min(middle(month), now) });
  }
  for (const who of all) {
    const dated = new Set(datedTrips(who).filter((t) => t.month <= thisMonth()).map((t) => t.code)), days = new Map<string, { codes: string[]; at: number }>();
    for (const code of who.codes) {
      const at = who.visitedAt[code];
      // The exact start of a day is a date someone typed in; anything else is the moment they tapped Traveled.
      if (!at || at % 900000 === 0 || at > now || dated.has(code) || code === who.home) continue;
      const day = new Date(at).toDateString(), group = days.get(day) ?? { codes: [], at };
      group.codes.push(code); group.at = Math.max(group.at, at); days.set(day, group);
    }
    for (const [day, g] of days) cards.push({ kind: 'added', id: `added:${who.handle}:${day}`, who, ...g });
  }
  const plans = cards.filter((c) => c.kind === 'plan').sort((a, b) => a.at - b.at).slice(0, 2);
  return [...plans, ...cards.filter((c) => c.kind !== 'plan').sort((a, b) => b.at - a.at)];
}

/** A drawn picture for a trip without a photo: one that fits the country, otherwise one that fits anywhere. */
const PLACES: [scene: string, codes: string][] = [
  ['aurora', 'no se fi is gl fo dk ee lv lt ru ca'], ['lantern', 'jp kr kp cn tw hk mo mn'], ['ruin', 'gr eg it mt cy'], ['arch', 'fr gb be nl lu ie'],
  ['crescent', 'tr ma tn dz ly jo sy iq ir pk uz tm az bn'], ['spires', 'ae qa kw bh sa'], ['dune', 'om ye sd mr eh td ne ml dj er so'], ['wonder', 'in bd'],
  ['mountain', 'ch at li ad pe bo cl np bt kg tj af ge am ls si sk'], ['wild', 'br co ec cr pa gt hn ni ve gy sr cd cg cm ga ke tz ug rw zm zw za nz la mm vn kh my id'],
  ['wave', 'mv sc mu fj ws to vu sb ki mh fm pw nr tv bs bb jm cu do ht tt ag dm gd kn lc vc pr cv km st lk ph au pt mg mx th'],
];
export function sceneOf(code: string) {
  const fits = PLACES.find(([, codes]) => codes.split(' ').includes(code));
  const any = ['plane', 'sun', 'blocks', 'mountain'];
  return fits ? fits[0] : any[(code.charCodeAt(0) * 7 + code.charCodeAt(1)) % any.length];
}
