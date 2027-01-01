/**
 * The Map tab: counts, search, daily streak, the map, its buttons and the country card.
 * The rest of the app is still the built version, so what this screen needs from it arrives through `deps`.
 */
import type * as ReactTypes from 'react';
import type { AppTheme } from './palettes';
import { findCities, plain, type City } from './search';
import type { MapState, Status, View, WorldMap } from './worldmap';
import world from './states.json';

interface Landmark { id: string; name: string; place: string; country: string; wonder?: boolean }
interface Country { code: string; name: string; continent: string }
interface AppState { theme: string; visited: string[]; wish: string[]; landmarks?: string[] }
type Component = ReactTypes.ComponentType<any>;

export interface MapScreenDeps {
  React: typeof ReactTypes;
  useStore(): AppState;
  themeOf(id: string): AppTheme;
  countries: Country[];
  nameOf(code: string): string;
  landmarkById(id: string): Landmark | undefined;
  landmarkSpots: Record<string, [number, number]>;
  tripsOf(state: AppState, code: string): unknown[];
  tripSummary(trips: unknown[]): string;
  markCountry(code: string, as: 'visited' | 'wish' | 'none'): void;
  daily: { closeExpired(): boolean; read(): any; modeNames: Record<string, string> };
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
const BASE = new URL('../map-data/', import.meta.url).href;
type State = [name: string, code: string, lon: number, lat: number, area: number, box: [number, number, number, number]];
const WORKER = new URL('./__WORKER__', import.meta.url).href;
// Starts downloading right away, side by side, instead of waiting for the screen to be drawn first.
const engine = () => import('./worldmap');
engine().catch(() => {});
fetch(WORKER).catch(() => {});
const states = world as unknown as State[];

export function makeMapScreen(deps: MapScreenDeps) {
  const { React, nameOf, TripSheet, DailyChallenge, LegendChip, MarkButton, sound } = deps;
  const { useCallback, useEffect, useMemo, useRef, useState } = React;

  return function MapScreen() {
    const state = deps.useStore();
    const t = deps.themeOf(state.theme);
    const [view, setView] = useState<View>('3d');
    const [picked, setPicked] = useState<{ code: string; name: string } | null>(null);
    const [tripFor, setTripFor] = useState<string | null>(null);
    const [pinId, setPinId] = useState<string | null>(null);
    const [dailyOpen, setDailyOpen] = useState(false);
    const [, refresh] = useState(0);
    const [showVisited, setShowVisited] = useState(true);
    const [showWish, setShowWish] = useState(true);
    const [showLandmarks, setShowLandmarks] = useState(true);
    const [query, setQuery] = useState('');
    const [cities, setCities] = useState<City[]>([]);
    const [found, setFound] = useState<MapState['found']>(null);
    const [failed, setFailed] = useState(false);
    const host = useRef<HTMLDivElement>(null);
    const map = useRef<WorldMap | null>(null);
    const search = useRef<HTMLInputElement>(null);

    const statusOf = useCallback((code: string): Status => {
      if (state.visited.includes(code)) return showVisited ? 'visited' : '';
      return showWish && state.wish.includes(code) ? 'wish' : '';
    }, [state.visited, state.wish, showVisited, showWish]);

    const pins = useMemo(() => (showLandmarks ? state.landmarks ?? [] : []).flatMap((id) => {
      const spot = deps.landmarkSpots[id];
      return spot ? [{ id, lat: spot[0], lon: spot[1] }] : [];
    }), [state.landmarks, showLandmarks]);

    const now = { theme: t, view, statusOf, pins, found, selected: picked?.code ?? null, paused: !!picked || !!tripFor || dailyOpen };
    const latest = useRef(now);
    latest.current = now;

    useEffect(() => {
      let closed = false;
      engine().then(({ createWorldMap }) => {
        if (closed || !host.current) return;
        map.current = createWorldMap(host.current, nameOf, latest.current, {
          onPick: (code, name) => { sound('tap'); setPinId(null); setFound(null); setPicked({ code, name }); },
          onPin: (id) => { sound('tap'); setPicked(null); setPinId(id); },
        }, BASE, WORKER);
      }).catch((error) => { console.error('The map could not start', error); if (!closed) setFailed(true); });
      return () => { closed = true; map.current?.destroy(); map.current = null; };
    }, []);
    useEffect(() => { map.current?.update(latest.current); }, [t, view, statusOf, pins, found, now.selected, now.paused]);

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
    const show = (code: string, spot: MapState['found']) => { setQuery(''); setPinId(null); setFound(spot); setPicked({ code, name: nameOf(code) }); };
    const openCountry = (code: string) => { show(code, null); map.current?.flyToCountry(code); };
    const openState = ([name, , lon, lat, , box]: State) => { show('us', { name, lon, lat }); map.current?.flyToBox(lon, lat, box); };
    const openCity = (c: City) => { show(c.key, { name: c.name, lon: c.lon, lat: c.lat }); map.current?.flyToPoint(c.lon, c.lat); };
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
    const daily = deps.daily.read();
    const pin = pinId ? deps.landmarkById(pinId) : undefined;
    const trips = picked ? deps.tripsOf(state, picked.code) : [];
    const button: ReactTypes.CSSProperties = {
      width: 36, height: 36, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink,
      cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0, fontSize: 20, fontWeight: 700, lineHeight: 1,
    };
    const hidden: ReactTypes.CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' };
    const card: ReactTypes.CSSProperties = { margin: '0 12px 8px', padding: 14, background: t.surface, borderRadius: 14 };

    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, position: 'relative' }}>
        {tripFor && <TripSheet code={tripFor} onClose={() => setTripFor(null)} />}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 16px 8px' }}>
          <div style={{ fontSize: 13, color: t.muted }}>
            <span style={{ color: t.ink, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{state.visited.length}</span>
            {' countries · '}{Math.round((state.visited.length / 195) * 100)}% of the world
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
        </button>

        <div style={{ flex: 1, minHeight: 0, position: 'relative', touchAction: 'none', overflow: 'hidden' }}>
          <div ref={host} style={{ position: 'absolute', inset: 0, isolation: 'isolate' }} />
          {failed && <div role="alert" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 32, textAlign: 'center', color: t.muted, fontSize: 14 }}>The map could not load. Check your connection, then reopen the app.</div>}

          <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, display: 'flex', alignItems: 'flex-end', gap: 8, zIndex: 3, pointerEvents: 'none' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, pointerEvents: 'auto' }}>
              <LegendChip t={t} c={t.visited} label="Traveled" on={showVisited} onClick={() => { sound('tap'); setShowVisited((v) => !v); }} />
              <LegendChip t={t} c={t.wish} label="Wants to go" on={showWish} onClick={() => { sound('tap'); setShowWish((v) => !v); }} />
            </div>
            <span style={{ flex: 1 }} />
            <div style={{ pointerEvents: 'auto' }}>
              <LegendChip t={t} c={GOLD} label="Landmarks" round on={showLandmarks} onClick={() => { sound('tap'); setShowLandmarks((v) => !v); }} />
            </div>
          </div>

          <div style={{ position: 'absolute', right: 12, top: 10, display: 'flex', flexDirection: 'column', gap: 6, zIndex: 3 }}>
            <button onClick={() => map.current?.zoomBy(1.6)} aria-label="Zoom in" style={button}>+</button>
            <button onClick={() => map.current?.zoomBy(0.625)} aria-label="Zoom out" style={button}>−</button>
            <button onClick={() => map.current?.reset()} aria-label={view === '3d' ? 'Show whole globe' : 'Show whole map'} style={button}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16" />
              </svg>
            </button>
          </div>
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
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, color: t.ink }}>{picked.name || nameOf(picked.code)}</div>
                {trips.length > 0 && <div style={{ fontSize: 12, color: t.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{deps.tripSummary(trips)}</div>}
              </div>
              <button onClick={() => { setTripFor(picked.code); setPicked(null); }} style={{ flexShrink: 0, border: 0, background: 'none', color: t.visited, fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: 0 }}>
                {trips.length ? 'Trip details' : 'Add trip details'}
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <MarkButton t={t} on={state.visited.includes(picked.code)} onClick={() => mark('visited')}>Traveled</MarkButton>
              <MarkButton t={t} on={state.wish.includes(picked.code)} onClick={() => mark('wish')}>Wants to go</MarkButton>
              <MarkButton t={t} on={false} onClick={() => mark('none')}>Clear</MarkButton>
            </div>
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
