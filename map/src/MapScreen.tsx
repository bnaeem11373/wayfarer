/**
 * The Map tab: counts, search, daily streak, the map, its buttons and the country card.
 * The rest of the app is still the built version, so what this screen needs from it arrives through `deps`.
 */
import type * as ReactTypes from 'react';
import { BASE, WORKER } from './files';
import type { AppTheme } from './palettes';
import { homeCountry } from './home';
import { homeOf, isGuest, readPlan, savePlan, whoIs } from './plan';
import { makeReplay } from './Replay';
import { allVisits, makeRoutePlanner, type Plan } from './RoutePlanner';
import { findCities, plain, type City } from './search';
import { hasCity, isPlanned, monthName, inOrder, spotsOf, stopAt, stopsOf, visitsOf, type Spot, type Stop, type Trip } from './trips';
import type { MapEvents, MapState, Status, View, WorldMap } from './worldmap';
import world from './states.json';

interface Landmark { id: string; name: string; place: string; country: string; wonder?: boolean }
interface Country { code: string; name: string; continent: string }
interface Friend { handle: string; name: string; visited: number; countries?: string[] }
interface AppState {
  theme: string; visited: string[]; wish: string[]; landmarks?: string[]; states?: string[]; stampOrder?: string[]; friends: Friend[];
  trips?: Record<string, Trip[]>; settings?: { units?: string }; profile?: { home?: string; homeAdded?: string }; visitedAt?: Record<string, number>; user?: { handle?: string; email?: string } | null;
}
/** What the card under the map is about: a country, or a state or city inside it. */
interface Picked { code: string; name: string; state?: string; city?: { name: string; lon: number; lat: number } }
type Component = ReactTypes.ComponentType<any>;

export interface MapScreenDeps {
  React: typeof ReactTypes;
  useStore(): AppState;
  setStore(change: (state: AppState) => AppState): void;
  themeOf(id: string): AppTheme;
  countries: Country[];
  nameOf(code: string): string;
  landmarkById(id: string): Landmark | undefined;
  landmarkSpots: Record<string, [number, number]>;
  tripsOf(state: AppState, code: string): Trip[];
  tripSummary(trips: Trip[]): string;
  knownCities(code: string): { name: string; lat: number; lon: number }[];
  markCountry(code: string, as: 'visited' | 'wish' | 'none'): void;
  places: {
    add(code: string, as: 'visited'): Promise<void>;
    saveTripAt(code: string, index: number | null, trip: Trip): Promise<number>;
    deleteTrip(code: string, index: number): Promise<void>;
  };
  friendName(friend: Friend): string;
  saveFile(name: string, file: Blob): Promise<void>;
  daily: { closeExpired(): boolean; read(): any; modeNames: Record<string, string> };
  /** Asks the server if the person who is signed in owns the app. */
  isOwner(): Promise<boolean>;
  /** Leaves the guest account and shows the page to sign up. The guest map stays on the phone. */
  signUp(): void;
  /** True once when another screen asked for the country search to open. */
  takeFindRequest(): boolean;
  sound(name: string): void;
  headingFont: string;
  TripSheet: Component;
  DailyChallenge: Component;
  LegendChip: Component;
  MarkButton: Component;
}

const GOLD = '#FFC93C';
type State = [name: string, code: string, lon: number, lat: number, area: number, box: [number, number, number, number]];
// Starts downloading right away, side by side, instead of waiting for the screen to be drawn first.
const engine = () => import('./worldmap');
engine().catch(() => {});
fetch(WORKER).catch(() => {});
const states = world as unknown as State[];
const stateName = (code: string) => states.find((s) => s[1].toLowerCase() === code)?.[0] ?? '';
const NO_TRIPS = {}, NONE: string[] = [];
/** The map stays when another tab opens, so that coming back does not build it again. */
let kept: { el: HTMLDivElement; map: WorldMap } | null = null;

export function makeMapScreen(deps: MapScreenDeps) {
  const { React, nameOf, TripSheet, DailyChallenge, LegendChip, MarkButton, sound } = deps;
  const { useCallback, useEffect, useMemo, useRef, useState } = React;
  const Replay = makeReplay(React), RoutePlanner = makeRoutePlanner(React);

  return function MapScreen() {
    const state = deps.useStore();
    const t = deps.themeOf(state.theme);
    const [view, setView] = useState<View>('3d');
    const [picked, setPicked] = useState<Picked | null>(null);
    const [tripFor, setTripFor] = useState<string | null>(null);
    const [pinId, setPinId] = useState<string | null>(null);
    const [dailyOpen, setDailyOpen] = useState(false);
    const [, refresh] = useState(0);
    const [showVisited, setShowVisited] = useState(true);
    const [showWish, setShowWish] = useState(true);
    const [showLandmarks, setShowLandmarks] = useState(true);
    const [showCities, setShowCities] = useState(true);
    const [spots, setSpots] = useState<Spot[]>([]);
    const [friendId, setFriendId] = useState<string | null>(null);
    const [friendsOpen, setFriendsOpen] = useState(false);
    const [hide, setHide] = useState({ you: false, both: false, them: false });
    const [route, setRoute] = useState<Stop[] | null>(null);
    const [plan, setPlan] = useState<Plan | null>(null);
    const [film, setFilm] = useState<{ title: string; dates: boolean; end: Stop; home?: string }>({ title: '', dates: false, end: { key: '', month: '' } });
    const [locked, setLocked] = useState(false);
    const [message, setMessage] = useState('');
    const [query, setQuery] = useState('');
    const [cities, setCities] = useState<City[]>([]);
    const [found, setFound] = useState<MapState['found']>(null);
    const [failed, setFailed] = useState(false);
    const host = useRef<HTMLDivElement>(null);
    const map = useRef<WorldMap | null>(null);
    const search = useRef<HTMLInputElement>(null);

    const friend = state.friends.find((f) => f.handle === friendId);
    const theirs = friend?.countries;
    const friendName = friend ? deps.friendName(friend).split(' ')[0] : '';
    const statusOf = useCallback((code: string): Status => {
      if (theirs) {
        const you = state.visited.includes(code), them = theirs.includes(code);
        return you && them ? (hide.both ? '' : 'both') : you ? (hide.you ? '' : 'visited') : them && !hide.them ? 'wish' : '';
      }
      if (state.visited.includes(code)) return showVisited ? 'visited' : '';
      return showWish && state.wish.includes(code) ? 'wish' : '';
    }, [state.visited, state.wish, showVisited, showWish, theirs, hide]);

    const pins = useMemo(() => (showLandmarks && !theirs ? state.landmarks ?? [] : []).flatMap((id) => {
      const spot = deps.landmarkSpots[id];
      return spot ? [{ id, lat: spot[0], lon: spot[1] }] : [];
    }), [state.landmarks, showLandmarks, theirs]);

    const allTrips = state.trips ?? NO_TRIPS;
    useEffect(() => {
      let old = false;
      spotsOf(allTrips, deps.knownCities, BASE).then((list) => { if (!old) setSpots(list); });
      return () => { old = true; };
    }, [allTrips]);
    // A city of a trip to come has the color of Wants to go, so it goes away with that button too.
    const cityPins = useMemo(() => (showCities && !theirs ? spots.filter((s) => showWish || !s.planned) : []), [spots, showCities, showWish, theirs]);
    const myStates = theirs ? NONE : state.states ?? NONE;
    useEffect(() => {
      if (!message) return;
      const timer = setTimeout(() => setMessage(''), 3200);
      return () => clearTimeout(timer);
    }, [message]);

    const now: MapState = {
      theme: t, view, statusOf, pins, found, cities: cityPins, states: myStates,
      selected: picked && !picked.state ? picked.code : null, selectedState: picked?.state ?? null, paused: !!picked || !!tripFor || dailyOpen || !!plan,
    };
    const latest = useRef(now);
    latest.current = now;

    useEffect(() => {
      let closed = false;
      const events: MapEvents = {
          onPick: (code, name) => { sound('tap'); setFriendsOpen(false); setPinId(null); setFound(null); setPicked({ code, name }); },
          onPin: (id) => { sound('tap'); setPicked(null); setPinId(id); },
          onState: (code) => { sound('tap'); setPinId(null); setFound(null); setPicked(code === 'dc' ? { code: 'us', name: nameOf('us') } : { code: 'us', name: stateName(code), state: code }); },
          onCity: ({ name, key, lon, lat }) => { sound('tap'); setPinId(null); setFound({ name, lon, lat }); setPicked({ code: key, name, city: { name, lon, lat } }); },
      };
      if (kept) {
        host.current!.append(kept.el);
        if (kept.map.wake(latest.current, events)) map.current = kept.map;
        else { kept.map.destroy(); kept.el.remove(); kept = null; }
      }
      if (!kept) engine().then(({ createWorldMap }) => {
        if (closed || !host.current) return;
        const el = document.createElement('div');
        el.style.cssText = 'position:absolute;inset:0';
        host.current.append(el);
        map.current = createWorldMap(el, nameOf, latest.current, events, BASE, WORKER);
        kept = { el, map: map.current };
      }).catch((error) => { console.error('The map could not start', error); if (!closed) setFailed(true); });
      return () => { closed = true; map.current?.sleep(); kept?.el.remove(); map.current = null; };
    }, []);
    useEffect(() => { map.current?.update(latest.current); }, [t, view, statusOf, pins, found, cityPins, myStates, now.selected, now.selectedState, now.paused]);

    useEffect(() => { if (deps.daily.closeExpired()) refresh((n) => n + 1); }, []);
    useEffect(() => {
      const focus = () => {
        const el = search.current;
        if (!el) return;
        deps.takeFindRequest();
        el.style.fontSize = '16px';
        el.focus({ preventScroll: true });
      };
      if (deps.takeFindRequest()) focus();
      window.addEventListener('wayfarer-find', focus);
      return () => window.removeEventListener('wayfarer-find', focus);
    }, []);

    useEffect(() => {
      let old = false;
      findCities(query, BASE, 7).then((hits) => { if (!old) setCities(hits); }).catch(() => { if (!old) setCities([]); });
      return () => { old = true; };
    }, [query]);

    const q = query.trim().toLowerCase();
    const results = q
      ? deps.countries
          .filter((c) => c.name.toLowerCase().includes(q))
          .sort((a, b) => {
            const as = a.name.toLowerCase().startsWith(q), bs = b.name.toLowerCase().startsWith(q);
            return as === bs ? a.name.length - b.name.length : Number(bs) - Number(as);
          })
          .slice(0, 4)
      : [];
    const stateHits = q ? states.filter((s) => plain(s[0]).startsWith(plain(q)) || s[1].toLowerCase() === q).slice(0, 3) : [];
    const cityHits = q ? cities.slice(0, Math.max(3, 7 - results.length - stateHits.length)) : [];
    const nothing = q && !results.length && !stateHits.length && !cityHits.length;
    const show = (code: string, spot: MapState['found'], more: Partial<Picked> = {}) => { setQuery(''); setPinId(null); setFound(spot); setPicked({ code, name: nameOf(code), ...more }); };
    const openCountry = (code: string) => { show(code, null); map.current?.flyToCountry(code); };
    const openState = ([name, code, lon, lat, , box]: State) => { show('us', { name, lon, lat }, code === 'DC' ? {} : { name, state: code.toLowerCase() }); map.current?.flyToBox(lon, lat, box); };
    const openCity = (c: City) => { show(c.key, { name: c.name, lon: c.lon, lat: c.lat }, { name: c.name, city: { name: c.name, lon: c.lon, lat: c.lat } }); map.current?.flyToPoint(c.lon, c.lat); };
    const choices = [
      ...results.map((c) => {
        const visited = state.visited.includes(c.code), wish = state.wish.includes(c.code);
        return { id: c.code, name: c.name, note: visited ? 'Traveled' : wish ? 'Wants to go' : c.continent, color: visited ? t.visited : wish ? t.wish : t.muted, go: () => openCountry(c.code) };
      }),
      ...stateHits.map((s) => ({ id: `state-${s[1]}`, name: s[0], note: 'US state', color: t.muted, go: () => openState(s) })),
      ...cityHits.map((c) => ({ id: `${c.name}${c.lon}${c.lat}`, name: c.name, note: `${c.state ? `${c.state}, ` : ''}${nameOf(c.key)}`, color: t.muted, go: () => openCity(c) })),
    ];
    const mark = (as: 'visited' | 'wish' | 'none') => {
      if (!picked) return;
      deps.markCountry(picked.code, as);
      sound(as === 'none' ? 'tap' : 'success');
      setPicked(null);
    };
    /** Lets go of the country, state or city and shows the whole globe again. What is marked stays marked. */
    const goBack = () => { sound('tap'); setPicked(null); setFound(null); map.current?.reset(); };
    const wholeCountry = () => { if (picked) { setFound(null); setPicked({ code: picked.code, name: nameOf(picked.code) }); } };
    const toggleState = (code: string) => {
      const on = !(state.states ?? []).includes(code);
      deps.setStore((s) => ({ ...s, states: on ? [...(s.states ?? []), code] : (s.states ?? []).filter((x) => x !== code) }));
      if (on && !state.visited.includes('us')) deps.places.add('us', 'visited');
      sound(on ? 'success' : 'tap');
    };
    /** Puts the city in that trip, or in a new one. Same saving as the trip page, so awards and stats follow. */
    const addCity = async (code: string, city: string, index: number | null) => {
      const trip = index == null ? { cities: [], month: '', nights: null, rating: 0, notes: '' } : deps.tripsOf(state, code)[index];
      if (!trip) return;
      if (!state.visited.includes(code) && !isPlanned(trip)) await deps.places.add(code, 'visited');
      await deps.places.saveTripAt(code, index, { ...trip, cities: [...trip.cities, city] });
      sound('success');
      setMessage(index == null ? `${city} is on your map. Add a date in Trip details.` : `${city} is on your map`);
    };
    const removeCity = async (code: string, city: string) => {
      const list = deps.tripsOf(state, code), index = list.findIndex((trip) => hasCity(trip, city));
      if (index < 0) return;
      const trip = list[index], cities = trip.cities.filter((c) => plain(c) !== plain(city));
      // A trip that only ever held this city has nothing left to keep.
      if (!cities.length && !trip.month && trip.nights == null && !trip.rating && !trip.notes) await deps.places.deleteTrip(code, index);
      else await deps.places.saveTripAt(code, index, { ...trip, cities });
      sound('tap');
    };
    const guest = isGuest(state);
    useEffect(() => {
      if (!locked) return;
      const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setLocked(false); };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }, [locked]);
    const [owner, setOwner] = useState(false), handle = state.user?.handle;
    useEffect(() => setOwner(false), [handle]);
    // Asked when the replay opens, so that the map itself never waits for it.
    useEffect(() => {
      if (!handle || !plan || owner) return;
      let old = false;
      deps.isOwner().then((yes) => { if (!old) setOwner(yes); }).catch(() => {});
      return () => { old = true; };
    }, [handle, !!plan]);
    const who = whoIs(state), home = homeOf(state, plan);
    const visits = useMemo(() => visitsOf(state), [state.visited, state.stampOrder, state.visitedAt, state.profile, allTrips]);
    const openRoute = () => {
      sound('tap');
      if (guest) { setFriendsOpen(false); setMessage(''); setLocked(true); return; } // the replay is for people with an account
      if (!visits.length) { setFriendsOpen(false); setMessage('Mark a country as traveled first. Then watch your trips fly by.'); return; }
      setPicked(null); setPinId(null); setFound(null); setFriendId(null); setFriendsOpen(false); setQuery(''); setRoute(null); setPlan(readPlan(who));
    };
    const changePlan = (next: Plan) => {
      setPlan(next);
      savePlan(who, next);
      if (next.homeAt !== plan?.homeAt) deps.setStore((s) => ({ ...s })); // home counts as traveled
    };
    const startReplay = async () => {
      if (!plan || guest) return;
      sound('tap');
      const homeStop = home && (await stopAt(home, '', deps.knownCities, BASE) ?? { key: home.key, month: '' });
      const stops = await stopsOf(inOrder(allVisits(visits, plan, home, owner), plan.order).filter((v) => !plan.off.includes(v.id)), homeStop, { takeoff: plan.home, back: plan.back }, deps.knownCities, BASE);
      setFilm({ title: plan.title.trim(), dates: plan.dates, home: home?.key, end: homeStop ? { ...homeStop, home: true } : stops[stops.length - 1] });
      setView('3d'); setPlan(null); setRoute(stops);
    };
    // The video counts and lights every country it flies to. Only the owner's can have one that is not marked as traveled.
    const flown = useMemo(() => (owner && route ? [...new Set([...state.visited, ...route.map((s) => s.key)])] : state.visited), [state.visited, owner, route]);
    const count = (test: (code: string) => boolean, list: string[]) => list.filter(test).length;
    const shared = theirs ? count((c) => theirs.includes(c), state.visited) : 0;
    const daily = deps.daily.read();
    const pin = pinId ? deps.landmarkById(pinId) : undefined;
    const trips = picked ? deps.tripsOf(state, picked.code) : [];
    // The trip that gives the city its color on the map: one you have made, or else the next one to come.
    const cityTrip = (() => {
      const list = picked?.city ? trips.map((trip, i) => ({ trip, i })).filter(({ trip }) => hasCity(trip, picked.city!.name)) : [];
      return (list.find(({ trip }) => !isPlanned(trip)) ?? list.sort((a, b) => a.trip.month.localeCompare(b.trip.month))[0])?.i ?? -1;
    })();
    const upcoming = cityTrip >= 0 && isPlanned(trips[cityTrip]) ? trips[cityTrip] : null;
    const button: ReactTypes.CSSProperties = {
      width: 36, height: 36, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink,
      cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0, fontSize: 20, fontWeight: 700, lineHeight: 1,
    };
    const hidden: ReactTypes.CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' };
    const pill = (on: boolean): ReactTypes.CSSProperties => ({
      display: 'inline-flex', alignItems: 'center', gap: 7, height: 36, padding: '0 12px', borderRadius: 10, cursor: 'pointer', fontSize: 13, fontWeight: 700, maxWidth: 190,
      border: `1px solid ${on ? t.accent : t.line}`, background: on ? t.accent : t.surface, color: on ? t.accentInk : t.ink,
    });
    const both = t.dark ? '#FFF3CF' : '#DE9B00';
    const title = picked ? picked.name || nameOf(picked.code) : '';
    /** Room for a thumb around small text, without making the card taller. */
    const tap: ReactTypes.CSSProperties = { padding: '12px 4px', margin: '-10px -4px', whiteSpace: 'nowrap' };
    const link: ReactTypes.CSSProperties = { flexShrink: 0, border: 0, background: 'none', color: t.visited, fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: 0 };
    const card: ReactTypes.CSSProperties = { margin: '0 12px 8px', padding: 14, background: t.surface, borderRadius: 14 };

    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, position: 'relative' }}>
        {plan && <RoutePlanner t={t} visits={visits} plan={plan} home={home} anywhere={owner} spots={spots} countries={deps.countries} states={states} findCities={(q) => findCities(q, BASE, 2000)} nameOf={nameOf} sound={sound} headingFont={deps.headingFont} onChange={changePlan} onStart={startReplay} onClose={() => setPlan(null)} />}
        {locked && (
          <div onClick={() => setLocked(false)} style={{ position: 'absolute', inset: 0, zIndex: 30, display: 'grid', placeItems: 'center', padding: 20, background: `color-mix(in srgb, ${t.bg} 82%, transparent)` }}>
            <div role="dialog" aria-modal="true" aria-labelledby="wf-locked" onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 340, boxSizing: 'border-box', padding: '22px 20px 12px', borderRadius: 20, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, textAlign: 'center', boxShadow: '0 18px 44px rgba(0,0,0,.4)' }}>
              <svg width="148" height="62" viewBox="0 0 148 62" fill="none" aria-hidden="true" style={{ display: 'block', margin: '0 auto' }}>
                <path d="M8 52C34 8 104 2 138 30" stroke={t.visited} strokeWidth="2.2" strokeLinecap="round" strokeDasharray="1 7" />
                <circle cx="8" cy="52" r="4.5" fill={t.visited} /><circle cx="138" cy="30" r="4.5" fill={t.wish} />
                <rect x="55" y="15" width="38" height="38" rx="12" fill={t.accent} />
                <path d="M68 33v-4a6 6 0 0 1 12 0v4" stroke={t.accentInk} strokeWidth="2.2" strokeLinecap="round" /><rect x="65.5" y="33" width="17" height="12" rx="3" fill={t.accentInk} />
              </svg>
              <h2 id="wf-locked" style={{ margin: '10px 0 6px', fontFamily: deps.headingFont, fontSize: 21, lineHeight: '26px', fontWeight: 800 }}>Replays need an account</h2>
              <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.45, color: t.muted, textWrap: 'balance' }}>Sign up for free and turn your trips into a video. Your new account starts with an empty map. The guest map stays on this device.</p>
              <button autoFocus onClick={() => { sound('tap'); deps.signUp(); }} style={{ width: '100%', minHeight: 48, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>Sign up or log in</button>
              <button onClick={() => { sound('tap'); setLocked(false); }} style={{ width: '100%', minHeight: 44, marginTop: 4, border: 0, background: 'none', color: t.ink, fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>Not now</button>
            </div>
          </div>
        )}
        {tripFor && <TripSheet code={tripFor} onClose={() => setTripFor(null)} />}

        {!route && <><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 16px 8px' }}>
          <div style={{ fontSize: 13, color: t.muted }}>
            <span style={{ color: t.ink, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{theirs ? shared : state.visited.length}</span>
            {theirs ? `${shared === 1 ? ' country' : ' countries'} in common with ${friendName}` : `${state.visited.length === 1 ? ' country' : ' countries'} · ${Math.round((state.visited.length / 195) * 100)}% of the world`}
          </div>
          <div role="tablist" style={{ display: 'flex', border: `1px solid ${t.line}`, borderRadius: 999, overflow: 'hidden' }}>
            {(['2d', '3d'] as const).map((v) => (
              <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} style={{
                border: 0, padding: '6px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                background: view === v ? t.accent : 'transparent', color: view === v ? t.accentInk : t.ink,
              }}>{v.toUpperCase()}</button>
            ))}
          </div>
        </div>

        <div style={{ position: 'relative', padding: '0 16px 6px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, height: 38, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, padding: '0 12px' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
            </svg>
            <span style={hidden}>Search countries, states and cities</span>
            <input ref={search} value={query} onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && choices[0]) { e.currentTarget.blur(); choices[0].go(); } }}
              placeholder="Find a country, state or city" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
              enterKeyHint="search" name="wf-country-search" inputMode="search"
              style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', background: 'transparent', color: t.ink, fontSize: 16 }} />
            {query && <button onClick={() => setQuery('')} aria-label="Clear search" style={{ border: 0, background: 'none', color: t.muted, cursor: 'pointer', padding: 0, fontSize: 16 }}>×</button>}
          </label>
          {choices.length > 0 && (
            <div style={{ position: 'absolute', left: 16, right: 16, top: 42, zIndex: 20, background: t.surface, border: `1px solid ${t.line}`, borderRadius: 12, maxHeight: 300, overflowY: 'auto', boxShadow: '0 12px 28px rgba(0,0,0,.4)' }}>
              {choices.map((c) => (
                <button key={c.id} onClick={c.go} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, width: '100%', padding: '10px 12px', border: 0, borderTop: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontSize: 14, cursor: 'pointer', textAlign: 'left' }}>
                  <span>{c.name}</span>
                  <span style={{ fontSize: 12, color: c.color, textAlign: 'right' }}>{c.note}</span>
                </button>
              ))}
            </div>
          )}
          {nothing && <div style={{ fontSize: 12, color: t.muted, padding: '6px 2px 0' }}>No place matches "{query}"</div>}
        </div>

        <button disabled={daily.done} onClick={() => { if (!daily.done) { sound('tap'); setDailyOpen(true); } }} style={{
          display: 'flex', alignItems: 'center', gap: 8, margin: '0 16px 8px', padding: '8px 12px', borderRadius: 12, textAlign: 'left',
          border: `1px solid ${daily.done ? t.line : t.visited}`, background: t.surface, cursor: daily.done ? 'default' : 'pointer',
        }}>
          <span style={{ fontFamily: deps.headingFont, fontWeight: 700, fontSize: 15, color: t.ink, flexShrink: 0 }}>Daily streak</span>
          <span style={{ fontSize: 13, color: t.ink, fontVariantNumeric: 'tabular-nums' }}>
            {daily.streak > 0 ? `${daily.streak} ${daily.streak === 1 ? 'day' : 'days'}` : 'Start today'}{daily.best > 0 ? ` · best ${daily.best}` : ''}
          </span>
          <span style={{ marginLeft: 'auto', fontSize: 12, color: daily.done ? t.muted : t.visited, flexShrink: 0 }}>
            {daily.done ? `${daily.forfeited ? 'No answer' : daily.correct ? 'Correct' : 'Missed'} · +${daily.points}`
              : daily.expired ? 'Close today' : `${deps.daily.modeNames[daily.mode]} · ${daily.seconds}s`}
          </span>
        </button></>}

        <div style={{ flex: 1, minHeight: 0, position: 'relative', touchAction: 'none', overflow: 'hidden' }}>
          <div ref={host} style={{ position: 'absolute', inset: 0, isolation: 'isolate' }} />
          {failed && <div role="alert" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 32, textAlign: 'center', color: t.muted, fontSize: 14 }}>The map could not load. Check your connection, then reopen the app.</div>}

          {route && map.current && (
            <Replay t={t} map={map.current} stops={route} title={film.title} dates={film.dates} end={film.end} home={film.home} visited={flown} name={state.user?.handle ? `@${state.user.handle}` : ''} miles={state.settings?.units === 'mi'}
              nameOf={nameOf} continentOf={(key: string) => deps.countries.find((c) => c.code === key)?.continent} save={deps.saveFile} sound={sound} headingFont={deps.headingFont} onEdit={openRoute} onClose={() => setRoute(null)} />
          )}

          {!route && <><div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, display: 'flex', alignItems: 'flex-end', gap: 8, zIndex: 3, pointerEvents: 'none' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, pointerEvents: 'auto' }}>
 {theirs && friend ? <>
                <LegendChip t={t} c={t.visited} label={`Only you ${state.visited.length - shared}`} on={!hide.you} onClick={() => { sound('tap'); setHide((h) => ({ ...h, you: !h.you })); }} />
                <LegendChip t={t} c={both} label={`Both ${shared}`} on={!hide.both} onClick={() => { sound('tap'); setHide((h) => ({ ...h, both: !h.both })); }} />
                <LegendChip t={t} c={t.wish} label={`Only ${friendName} ${count((c) => !state.visited.includes(c), theirs)}`} on={!hide.them} onClick={() => { sound('tap'); setHide((h) => ({ ...h, them: !h.them })); }} />
              </> : <>
              <LegendChip t={t} c={t.visited} label="Traveled" on={showVisited} onClick={() => { sound('tap'); setShowVisited((v) => !v); }} />
              <LegendChip t={t} c={t.wish} label="Wants to go" on={showWish} onClick={() => { sound('tap'); setShowWish((v) => !v); }} />
              </>}
            </div>
            <span style={{ flex: 1 }} />
            {!theirs && <div style={{ pointerEvents: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
              {spots.length > 0 && <LegendChip t={t} c={t.dark ? '#FFFFFF' : t.ink} label="My cities" round on={showCities} onClick={() => { sound('tap'); setShowCities((v) => !v); }} />}
              <LegendChip t={t} c={GOLD} label="Landmarks" round on={showLandmarks} onClick={() => { sound('tap'); setShowLandmarks((v) => !v); }} />
            </div>}
          </div>

          <div style={{ position: 'absolute', left: 12, top: 10, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, zIndex: 4 }}>
            <button onClick={openRoute} style={pill(false)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{guest
                ? <><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" /><path d="M8 11V7.5a4 4 0 0 1 8 0V11" fill="none" stroke="currentColor" strokeWidth="2.2" /></>
                : <path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z" />}</svg>
              Replay trips{guest && <span style={hidden}>(needs an account)</span>}
            </button>
            <button onClick={() => { sound('tap'); if (theirs) { setFriendId(null); setHide({ you: false, both: false, them: false }); } else { setMessage(''); setFriendsOpen((v) => !v); } }}
              aria-expanded={friendsOpen} aria-label={theirs ? `Stop comparing with ${friendName}` : 'Friends on your map'} style={pill(!!theirs)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-4 3-6.5 6.5-6.5s6.5 2.5 6.5 6.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14c2.2.8 3.5 2.8 3.5 6" /></svg>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{theirs ? `${friendName}  ×` : 'Friends'}</span>
            </button>
            {friendsOpen && !theirs && (
              <div style={{ width: 232, maxHeight: 230, overflowY: 'auto', touchAction: 'pan-y', background: t.surface, border: `1px solid ${t.line}`, borderRadius: 12, boxShadow: '0 12px 28px rgba(0,0,0,.4)' }}>
                {state.friends.map((f, i) => (
                  <button key={f.handle} disabled={!f.countries} onClick={() => { sound('tap'); setFriendsOpen(false); setPicked(null); setPinId(null); setFriendId(f.handle); map.current?.reset(); }}
                    style={{ display: 'flex', justifyContent: 'space-between', gap: 10, width: '100%', padding: '11px 12px', border: 0, borderTop: i ? `1px solid ${t.line}` : 0, background: 'transparent', color: f.countries ? t.ink : t.muted, fontSize: 14, fontWeight: 600, cursor: f.countries ? 'pointer' : 'default', textAlign: 'left' }}>
                    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{deps.friendName(f)}</span>
                    <span style={{ fontSize: 12, fontWeight: 500, color: t.muted, flexShrink: 0 }}>{f.countries ? `${f.countries.length} ${f.countries.length === 1 ? 'country' : 'countries'}` : 'No map yet'}</span>
                  </button>
                ))}
                {!state.friends.length && <div style={{ padding: 12, fontSize: 13, lineHeight: 1.4, color: t.muted }}>Add a friend in Social. Then see here where you have both been.</div>}
              </div>
            )}
          </div>

          {message && <div role="status" style={{ position: 'absolute', left: 60, right: 60, top: 104, zIndex: 5, margin: '0 auto', width: 'fit-content', padding: '9px 14px', borderRadius: 12, background: t.surface, border: `1px solid ${t.line}`, color: t.ink, fontSize: 13, textAlign: 'center', boxShadow: '0 8px 20px rgba(0,0,0,.3)' }}>{message}</div>}

          <div style={{ position: 'absolute', right: 12, top: 10, display: 'flex', flexDirection: 'column', gap: 6, zIndex: 3 }}>
            <button onClick={() => map.current?.zoomBy(1.6)} aria-label="Zoom in" style={button}>+</button>
            <button onClick={() => map.current?.zoomBy(0.625)} aria-label="Zoom out" style={button}>−</button>
            <button onClick={() => map.current?.reset()} aria-label={view === '3d' ? 'Show whole globe' : 'Show whole map'} style={button}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16" />
              </svg>
            </button>
          </div></>}
        </div>

        {pin && !picked && (
          <div style={{ ...card, border: `1px solid ${GOLD}`, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ width: 38, height: 38, borderRadius: 12, background: GOLD, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2A1E00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" />
              </svg>
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, color: t.ink }}>{pin.name}</div>
              <div style={{ fontSize: 12, color: t.muted }}>{pin.place}, {nameOf(pin.country)}{pin.wonder ? ' · New 7 Wonder' : ''}</div>
            </div>
            <button onClick={() => setPinId(null)} aria-label="Close" style={{ border: 0, background: 'none', color: t.muted, cursor: 'pointer', fontSize: 20, padding: 4 }}>×</button>
          </div>
        )}

        {picked && (
          <div style={{ ...card, border: `1px solid ${t.line}` }}>
            <div style={{ marginBottom: 10 }}>
              {/* Name, trip, way back. The trip is in the middle; only a very long name pushes it over a little. */}
              <div style={{ display: 'grid', gridTemplateColumns: `minmax(min-content, 1fr) auto ${title.length > 22 ? 'auto' : 'minmax(min-content, 1fr)'}`, alignItems: 'center', columnGap: 8 }}>
                <div style={{ fontWeight: 700, color: t.ink, lineHeight: 1.25 }}>{title}</div>
                {(picked.state || (picked.city && cityTrip < 0))
                  ? <button onClick={wholeCountry} style={{ ...link, ...tap }}>Whole country</button>
                  : <button onClick={() => { setTripFor(picked.code); setPicked(null); }} style={{ ...link, ...tap }}>{trips.length ? 'Trip details' : 'Add trip details'}</button>}
                <button onClick={goBack} aria-label={`Go back to the ${view === '3d' ? 'globe' : 'map'}`} style={{ ...link, ...tap, justifySelf: 'end', display: 'inline-flex', alignItems: 'center', gap: 4, color: t.muted, fontSize: 12, fontWeight: 600 }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>Go back
                </button>
              </div>
              <div style={{ fontSize: 12, color: t.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {picked.state ? 'United States'
                : upcoming ? <><b style={{ color: t.wish }}>{upcoming.booked ? 'Confirmed' : 'Planned'} for {monthName(upcoming.month, 'long')}</b> · {nameOf(picked.code)}</>
                : picked.city ? `${nameOf(picked.code)}${cityTrip >= 0 ? ` · in your ${[monthName(trips[cityTrip].month), 'trip'].filter(Boolean).join(' ')}` : ''}`
                  : theirs ? (state.visited.includes(picked.code) ? (theirs.includes(picked.code) ? `You and ${friendName} have both been here` : 'Only you have been here') : theirs.includes(picked.code) ? `Only ${friendName} has been here` : 'Neither of you has been here')
                    : deps.tripSummary(trips)}
              </div>
            </div>
            {picked.state ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <MarkButton t={t} on={(state.states ?? []).includes(picked.state)} onClick={() => toggleState(picked.state!)}>{(state.states ?? []).includes(picked.state) ? 'You have been here' : 'I have been here'}</MarkButton>
              </div>
            ) : picked.city ? (
              <div style={{ display: 'flex', gap: 8 }}>
                {cityTrip >= 0
                  ? <MarkButton t={t} on={false} onClick={() => removeCity(picked.code, picked.city!.name)}>Remove from trip</MarkButton>
                  : <>
                    {trips.map((trip, i) => ({ trip, i })).filter(({ trip }) => trip.cities.length < 10).slice(0, 2).map(({ trip, i }) => (
                      <MarkButton key={i} t={t} on={false} onClick={() => addCity(picked.code, picked.city!.name, i)}>{trip.month ? `Add to ${monthName(trip.month)}` : 'Add to my trip'}</MarkButton>
                    ))}
                    <MarkButton t={t} on={!trips.length} onClick={() => addCity(picked.code, picked.city!.name, null)}>{trips.length ? 'New trip' : 'I have been here'}</MarkButton>
                  </>}
              </div>
            ) : picked.code === homeCountry(state) ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 36, fontSize: 13, color: t.ink }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={t.visited} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6" /></svg>
                Your home country. It counts as traveled.
              </div>
            ) : <div style={{ display: 'flex', gap: 8 }}>
              <MarkButton t={t} on={state.visited.includes(picked.code)} onClick={() => mark('visited')}>Traveled</MarkButton>
              <MarkButton t={t} on={state.wish.includes(picked.code)} onClick={() => mark('wish')}>Wants to go</MarkButton>
              <MarkButton t={t} on={false} onClick={() => mark('none')}>Clear</MarkButton>
            </div>}
          </div>
        )}

        {dailyOpen && (
          <div style={{ position: 'absolute', inset: 0, zIndex: 40 }}>
            <DailyChallenge t={t} onExit={() => { setDailyOpen(false); refresh((n) => n + 1); }} />
          </div>
        )}
      </div>
    );
  };
}
