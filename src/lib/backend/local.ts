import { setState, getState, wipeEverything } from '../store';
import { landmarkById } from '../landmarks';
import { localGames } from './localGames';
import { localFeed } from './localFeed';
import { BackendError, type Backend, type User } from './types';

const DEMO = { email: 'demo@wayfarer.app', pw: 'Travel2026!' };
const handleOf = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, '.').slice(0, 20) || 'traveler';
/** Keep the first time a country was logged; drop it when removed. */
const stamp = (m: Record<string, number> | undefined, c: string, on: boolean) => {
  const n = { ...(m ?? {}) };
  if (on) n[c] = n[c] ?? Date.now(); else delete n[c];
  return n;
};
/** The earliest dated trip becomes the country's first-visit date (drives stats and year in review). */
const firstVisit = (m: Record<string, number> | undefined, c: string, trips: { month: string }[]) => {
  const n = { ...(m ?? {}) };
  const months = trips.map(x => x.month).filter(Boolean).sort();
  if (months[0]) { const [y, mo] = months[0].split('-').map(Number); n[c] = new Date(y, mo - 1, 15).getTime(); }
  return n;
};
const login = (u: Omit<User, 'id'>): User => {
  const user = { id: `local-${u.handle}`, ...u };
  setState(st => ({ ...st, user: { name: user.name, email: user.email, handle: user.handle } }));
  return user;
};

/** On-device backend. Same contract the Supabase version will implement. */
export const localBackend: Backend = {
  name: 'On this device',
  auth: {
    async signUp(name, email, password) {
      if (name.trim().length < 2) throw new BackendError('Enter your name.');
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new BackendError('Enter a valid email address.');
      if (password.length < 6) throw new BackendError('Password must be at least 6 characters.');
      return login({ name: name.trim(), email, handle: handleOf(name) });
    },
    async signIn(email, password) {
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) throw new BackendError('Enter a valid email address.');
      if (email.trim().toLowerCase() === 'bilal@admin.com' && password === 'admin1') return login({ name: 'Bilal Naeem', email: 'bilal@admin.com', handle: 'bilal.admin' });
      if (password.length < 6) throw new BackendError('Password must be at least 6 characters.');
      if (email.toLowerCase() === DEMO.email && password === DEMO.pw) return login({ name: 'Demo Traveler', email: DEMO.email, handle: 'demo.traveler' });
      const nm = email.split('@')[0];
      return login({ name: nm, email, handle: handleOf(nm) });
    },
    async signInGuest() { return login({ name: 'Guest', email: 'guest@wayfarer.app', handle: 'guest' }); },
    async signInProvider(p) { return login({ name: 'Bilal Naeem', email: `bilal@${p}.id`, handle: 'bilal.n' }); },
    async signOut() { setState(st => ({ ...st, user: null })); },
    async deleteAccount() { wipeEverything(); },
  },
  places: {
    async mark(c, kind) {
      setState(st => ({
        ...st,
        visited: kind === 'visited' ? Array.from(new Set([...st.visited, c])) : st.visited.filter(x => x !== c),
        wish: kind === 'wish' ? Array.from(new Set([...st.wish, c])) : st.wish.filter(x => x !== c),
        visitedAt: stamp(st.visitedAt, c, kind === 'visited'),
      }));
    },
    async add(c, kind) {
      setState(st => ({
        ...st, [kind]: [c, ...st[kind].filter(x => x !== c)],
        ...(kind === 'visited' ? { wish: st.wish.filter(x => x !== c), visitedAt: stamp(st.visitedAt, c, true) } : {}),
      }));
    },
    async remove(c, kind) {
      setState(st => ({ ...st, [kind]: st[kind].filter(x => x !== c), ...(kind === 'visited' ? { visitedAt: stamp(st.visitedAt, c, false) } : {}) }));
    },
    async saveTrip(c, trip) { await localBackend.places.saveTripAt(c, 0, trip); },
    async saveTripAt(c, index, trip) {
      const cities = Array.from(new Set(trip.cities.map(x => x.trim()).filter(Boolean))).slice(0, 8);
      const rating = Math.max(0, Math.min(5, Math.round(trip.rating)));
      const nights = trip.nights == null || isNaN(trip.nights) ? null : Math.max(0, Math.min(365, Math.round(trip.nights)));
      const clean = { cities, month: /^\d{4}-\d{2}$/.test(trip.month) ? trip.month : '', nights, rating, notes: trip.notes.slice(0, 280) };
      let at = 0;
      setState(st => {
        const list = [...(st.trips?.[c] ?? [])];
        if (index == null || index >= list.length) { list.push(clean); at = list.length - 1; } else { list[index] = clean; at = index; }
        // Keep visits newest first; undated ones last
        const order = list.map((tr, i) => ({ tr, i })).sort((a, b) => (b.tr.month || '0').localeCompare(a.tr.month || '0'));
        at = order.findIndex(o => o.i === at);
        const sorted = order.map(o => o.tr);
        return { ...st, trips: { ...(st.trips ?? {}), [c]: sorted }, visitedAt: firstVisit(st.visitedAt, c, sorted) };
      });
      return at;
    },
    async deleteTrip(c, index) {
      setState(st => {
        const list = (st.trips?.[c] ?? []).filter((_, i) => i !== index);
        return { ...st, trips: { ...(st.trips ?? {}), [c]: list }, visitedAt: firstVisit(st.visitedAt, c, list) };
      });
    },
    async setLandmark(id, seen) {
      const lm = landmarkById(id);
      if (!lm) throw new BackendError('Unknown landmark.');
      setState(st => {
        const cur = st.landmarks ?? [];
        const landmarks = seen ? Array.from(new Set([...cur, id])) : cur.filter(x => x !== id);
        if (!seen || st.visited.includes(lm.country)) return { ...st, landmarks };
        // Seeing a landmark means you've been to its country
        return { ...st, landmarks, visited: [lm.country, ...st.visited], wish: st.wish.filter(x => x !== lm.country), visitedAt: stamp(st.visitedAt, lm.country, true) };
      });
    },
  },
  friends: {
    async add(raw) {
      const h = raw.trim().replace(/^@/, '').toLowerCase();
      if (!/^[a-z0-9._]{3,20}$/.test(h)) throw new BackendError('Handles are 3–20 letters, numbers, dots or underscores.');
      if (getState().friends.some(f => f.handle === h)) throw new BackendError(`@${h} is already your friend.`);
      const base = h.split(/[._]/)[0] || h;
      const row = { handle: h, name: base[0].toUpperCase() + base.slice(1), visited: (h.length * 7) % 28 + 3 };
      setState(st => ({ ...st, friends: [...st.friends, row] }));
      return row;
    },
    async remove(h) { setState(st => ({ ...st, friends: st.friends.filter(x => x.handle !== h) })); },
  },
  games: localGames,
  feed: localFeed,
};
