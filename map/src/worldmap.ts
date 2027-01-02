/**
 * The world map: one engine for the 3D globe and the flat 2D map.
 * It knows nothing about React. MapScreen.tsx creates it once and calls update() when something changes.
 */
import * as maplibre from 'maplibre-gl';
import type { Feature, FeatureCollection } from 'geojson';
import { Flight } from './flight';
import { linesFor, mix, type AppTheme } from './palettes';
import stateList from './states.json';
import world from './world.json';

export type View = '2d' | '3d';
/** `both` is for a friend's map: you have both been there. */
export type Status = 'visited' | 'wish' | 'both' | '';
export interface Pin { id: string; lat: number; lon: number }
/** A city from your trips. */
export interface CitySpot { name: string; lon: number; lat: number; planned: boolean }
type Box = [west: number, south: number, east: number, north: number];

export interface MapState {
  theme: AppTheme;
  view: View;
  statusOf(key: string): Status;
  pins: Pin[];
  cities: CitySpot[];
  /** US states you have been to, as small letters: 'tx'. */
  states: readonly string[];
  selected: string | null;
  selectedState: string | null;
  /** A state or city picked in search, marked on the map. */
  found: { name: string; lon: number; lat: number } | null;
  /** Stops the slow spin, for example while a country card is open. */
  paused: boolean;
}

export interface WorldMap {
  update(next: Partial<MapState>): void;
  flyToCountry(key: string): void;
  flyToBox(lon: number, lat: number, box: Box): void;
  flyToPoint(lon: number, lat: number): void;
  zoomBy(factor: number): void;
  reset(): void;
  /** Flies a plane along the stops on the globe. Coloring starts empty and fills up on the way. */
  play(film: Film): { stop(): void };
  /** Another tab is open. The map keeps everything it has drawn, but it stands still. */
  sleep(): void;
  /** Back again, the same as a new map would be. False when the phone took its memory away: then it needs a new one. */
  wake(next: MapState, events: MapEvents): boolean;
  destroy(): void;
}
export interface MapEvents {
  onPick(key: string, name: string): void;
  onPin(id: string): void;
  onState(code: string): void;
  onCity(city: { name: string; key: string; lon: number; lat: number }): void;
}
export interface Film {
  stops: { key: string; lon?: number; lat?: number }[];
  visited: readonly string[];
  /** What the last turn of the globe ends on. */
  end: { key: string; lon?: number; lat?: number };
  /** How long the first title stays before takeoff, in milliseconds. */
  opening: number;
  /** The plane leaves for this stop. */
  onLeave(index: number): void;
  /** The plane just landed at this stop, after this many kilometers in total. */
  onStop(index: number, km: number): void;
  /** Every stop is done; the globe takes one last turn and comes to rest at home. */
  onFinale(): void;
  onEnd(): void;
  /** After every drawn frame, with what is on screen: the globe, the route above it, and how wide the globe is. */
  onFrame(globe: HTMLCanvasElement, route: HTMLCanvasElement, radius: number): void;
}

/** key: [name if the app does not list it, lon, lat, area, box] */
const places = world.places as unknown as Record<string, [string, number, number, number, Box]>;
const states = stateList as unknown as [name: string, code: string, lon: number, lat: number, area: number, box: Box][];

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
const HOME = { '3d': { lon: 15, lat: 18 }, '2d': { lon: 12, lat: 30 } };
const TILE_ZOOM = 6;
const MAX_ZOOM = 10;
const SPIN_DELAY = 7000;
const SPIN_SPEED = 4.5; // degrees a second for the whole globe
const UNROLL_MS = 900;
// The first name only carries the weight: the map reads it from the name, then uses the phone's own font.
const FONT = ['Map Semibold', 'ui-rounded', 'system-ui', 'sans-serif'];
const FONT_SMALL = ['Map Medium', 'ui-rounded', 'system-ui', 'sans-serif'];
const SHORT: Record<string, string> = { 'Hong Kong S.A.R.': 'Hong Kong', 'Macao S.A.R': 'Macau', Aland: 'Åland Islands', 'Saint Barthelemy': 'Saint Barthélemy' };
const NO_NAME = /Spratly|Siachen|Bajo Nuevo|Serranilla|Scarborough/;

const point = (lon: number, lat: number, properties: object): Feature => ({
  type: 'Feature', properties, geometry: { type: 'Point', coordinates: [lon, lat] },
});
const collection = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features });
const status = (visited: any, wish: any, none: any, both = visited, part = none): any => [
  'match', ['coalesce', ['feature-state', 'status'], ''], 'visited', visited, 'wish', wish, 'both', both, 'part', part, none,
];
const byZoom = (...stops: any[]): any => ['interpolate', ['linear'], ['zoom'], ...stops];

/** Which tiles hold anything. Empty ocean is never requested. */
const tileBits = Uint8Array.from(atob(world.tiles), (c) => c.charCodeAt(0));
function hasTile(z: number, x: number, y: number) {
  const i = (4 ** z - 1) / 3 + x * 2 ** z + y;
  return (tileBits[i >> 3] >> (i & 7)) & 1;
}
let tileBase = '';
maplibre.addProtocol('world', async ({ url }, { signal }) => {
  const [z, x, y] = url.slice('world://'.length).split('/').map(Number);
  if (!hasTile(z, x, y)) return { data: new ArrayBuffer(0) };
  const r = await fetch(`${tileBase}tiles/${z}/${x}/${y}.pbf?v=${world.version}`, { signal });
  if (!r.ok) throw new Error(`Map tile ${z}/${x}/${y}: ${r.status}`);
  return { data: await r.arrayBuffer() };
});

/** Bigger cities first. Those with a marker of their own step aside. */
function cityFilter(except: string[] = []): any {
  const at = (z: number) => ['all', ['<=', ['get', 'z'], z], ['!', ['in', ['get', 'name'], ['literal', except]]]];
  const steps: any[] = ['step', ['zoom'], at(3)];
  for (let z = 4; z <= MAX_ZOOM; z++) steps.push(z, at(z));
  return steps;
}
function stateFilter(except = ''): any {
  const at = (area: number) => ['all', ['>=', ['get', 'area'], area], ['!=', ['get', 'name'], except]];
  return ['step', ['zoom'], at(25), 3.4, at(8), 4.2, at(0.4), 6, at(0)];
}

function buildStyle(nameOf: (key: string) => string): maplibre.StyleSpecification {
  const labels = Object.entries(places).flatMap(([key, [own, lon, lat, area]]) => {
    if (NO_NAME.test(own)) return [];
    // Antarctica is huge on paper, but its name should never push another one away.
    return [point(lon, lat, { key, name: own ? SHORT[own] ?? own : nameOf(key), area: own === 'Antarctica' ? 8 : area, listed: !own })];
  });
  const text = (size: any, more = {}): any => ({
    'text-field': ['get', 'name'], 'text-font': FONT_SMALL, 'text-size': size, 'text-padding': 3, 'text-max-width': 8, ...more,
  });
  // Rounded corners are many times more work to draw, and only show up close.
  const round: any = { 'line-join': ['step', ['zoom'], 'bevel', 3.5, 'round'], 'line-cap': ['step', ['zoom'], 'butt', 3.5, 'round'] };
  const tile = (layer: string): any => ({ source: 'world', 'source-layer': layer });
  const min = (area: number): any => ['>=', ['get', 'area'], area];
  // Up close the state names take over from the big United States label.
  const past = (area: number): any => ['all', min(area), ['!=', ['get', 'key'], 'us']];
  const geojson = (data: FeatureCollection, more = {}): any => ({ type: 'geojson', data, ...more });

  return {
    version: 8,
    projection: { type: 'vertical-perspective' },
    sources: {
      world: { type: 'vector', tiles: ['world://{z}/{x}/{y}'], maxzoom: TILE_ZOOM, promoteId: { land: 'key', states: 'code' } } as any,
      labels: geojson(collection(labels), { promoteId: 'key' }),
      states: geojson(collection(states.map(([name, , lon, lat, area]) => point(lon, lat, { name, area })))),
      pins: geojson(EMPTY),
      trips: geojson(EMPTY),
      found: geojson(EMPTY),
    },
    layers: [
      { id: 'ocean', type: 'background' },
      // The coast and border lines already give smooth edges, so the fill skips drawing its own.
      { id: 'land', type: 'fill', ...tile('land'), paint: { 'fill-antialias': false } },
      { id: 'state-fill', type: 'fill', ...tile('states'), paint: { 'fill-antialias': false, 'fill-opacity': ['case', ['boolean', ['feature-state', 'on'], false], 1, 0] as any } },
      { id: 'lakes', type: 'fill', ...tile('lakes') },
      { id: 'coast', type: 'line', ...tile('borders'), filter: ['==', ['get', 'kind'], 'coast'], layout: round, paint: { 'line-width': byZoom(0, 0.4, 3, 0.8, 8, 1.4) } },
      { id: 'regions', type: 'line', ...tile('regions'), minzoom: 3, filter: ['==', ['get', 'us'], 0], layout: round, paint: { 'line-width': byZoom(3, 0.5, 8, 1.1), 'line-opacity': byZoom(3.2, 0, 4.2, 1) } },
      { id: 'us-states', type: 'line', ...tile('regions'), minzoom: 1.6, filter: ['==', ['get', 'us'], 1], layout: round, paint: { 'line-width': byZoom(2, 0.5, 8, 1.4), 'line-opacity': byZoom(1.6, 0, 2.3, 1) } },
      { id: 'borders', type: 'line', ...tile('borders'), filter: ['==', ['get', 'kind'], 'border'], layout: round, paint: { 'line-width': byZoom(0, 0.5, 3, 1, 8, 2) } },
      { id: 'selected', type: 'line', ...tile('land'), filter: ['==', ['get', 'key'], ''], layout: round, paint: { 'line-width': byZoom(0, 1.8, 4, 2.6) } },
      { id: 'selected-state', type: 'line', ...tile('states'), filter: ['==', ['get', 'code'], ''], layout: round, paint: { 'line-width': byZoom(2, 1.8, 6, 2.8) } },
      // Places too small to see from far away still get a dot, so a trip to Malta shows up.
      { id: 'small-places', type: 'circle', source: 'labels', filter: ['all', ['<', ['get', 'area'], 0.15], ['get', 'listed']], maxzoom: 7, paint: { 'circle-radius': status(4, 4, 1.7, 4), 'circle-opacity': byZoom(6, 1, 7, 0), 'circle-stroke-opacity': byZoom(6, 1, 7, 0) } },
      { id: 'city-dots', type: 'circle', ...tile('cities'), minzoom: 3, filter: cityFilter(), paint: { 'circle-radius': byZoom(3, 1.6, 6, 2.4, 10, 3.2), 'circle-opacity': byZoom(3, 0, 3.4, 0.9) } },
      { id: 'city-names', type: 'symbol', ...tile('cities'), minzoom: 3.3, filter: cityFilter(), layout: text(byZoom(3, 10.5, 8, 12.5), { 'text-variable-anchor': ['bottom', 'top', 'left', 'right'], 'text-radial-offset': 0.45, 'text-justify': 'auto', 'symbol-sort-key': ['get', 'n'] }), paint: { 'text-halo-width': 1.3 } },
      { id: 'state-names', type: 'symbol', source: 'states', minzoom: 2.8, filter: stateFilter(), layout: text(byZoom(3, 9.5, 6, 12.5), { 'text-transform': 'uppercase', 'text-letter-spacing': 0.1, 'symbol-sort-key': ['-', 0, ['get', 'area']] }), paint: { 'text-halo-width': 1.4 } },
      {
        id: 'country-names', type: 'symbol', source: 'labels',
        filter: ['step', ['zoom'], min(60), 1.2, min(22), 1.9, min(7), 2.7, min(1.5), 3.4, past(0.15), 4.5, past(0)] as any,
        layout: text(
          ['interpolate', ['linear'], ['zoom'], 0.5, ['interpolate', ['linear'], ['get', 'area'], 20, 10, 800, 13.5], 4, ['interpolate', ['linear'], ['get', 'area'], 1, 12, 300, 18]],
          { 'text-font': FONT, 'text-padding': 5, 'symbol-sort-key': ['-', 0, ['get', 'area']] },
        ),
        paint: { 'text-halo-width': 1.5 },
      },
      { id: 'trip-glow', type: 'circle', source: 'trips', paint: { 'circle-radius': byZoom(0, 9, 3, 17, 7, 28), 'circle-blur': 0.9, 'circle-opacity': 0.9 } },
      { id: 'trip-dots', type: 'circle', source: 'trips', paint: { 'circle-radius': byZoom(0, 1.7, 3, 3.2, 7, 5.5), 'circle-stroke-width': byZoom(0, 0.8, 4, 1.8) } },
      { id: 'trip-names', type: 'symbol', source: 'trips', minzoom: 2.9, layout: text(byZoom(3, 12, 8, 14.5), { 'text-font': FONT, 'text-variable-anchor': ['bottom', 'top', 'left', 'right'], 'text-radial-offset': 0.6, 'text-justify': 'auto' }), paint: { 'text-halo-width': 1.7 } },
      { id: 'pins', type: 'circle', source: 'pins', paint: { 'circle-radius': byZoom(1, 3.2, 4, 6.5), 'circle-color': '#FFC93C', 'circle-stroke-width': byZoom(1, 1.3, 4, 2), 'circle-stroke-color': '#FFFFFF' } },
      { id: 'found-dot', type: 'circle', source: 'found', paint: { 'circle-radius': 6, 'circle-stroke-width': 3 } },
      { id: 'found-name', type: 'symbol', source: 'found', layout: text(15, { 'text-font': FONT, 'text-anchor': 'bottom', 'text-offset': [0, -0.8], 'text-allow-overlap': true }), paint: { 'text-halo-width': 2 } },
    ],
  } as maplibre.StyleSpecification;
}

/** Width of the globe on screen, seen from the map camera. */
const globeMath = {
  cameraDistance: (height: number) => height / 2 / Math.tan((36.87 / 2) * (Math.PI / 180)),
  radius(zoom: number, lat: number, height: number) {
    const r = (512 * 2 ** zoom) / (2 * Math.PI * Math.cos((lat * Math.PI) / 180));
    const d = this.cameraDistance(height);
    return d * Math.tan(Math.asin(r / (d + r)));
  },
  zoomFor(radius: number, lat: number, height: number) {
    const d = this.cameraDistance(height);
    const s = Math.sin(Math.atan(radius / d));
    return Math.log2((((s * d) / (1 - s)) * 2 * Math.PI * Math.cos((lat * Math.PI) / 180)) / 512);
  },
};

export function createWorldMap(
  host: HTMLElement,
  nameOf: (key: string) => string,
  initial: MapState,
  events: MapEvents,
  base: string,
  workerUrl: string,
): WorldMap {
  let state = initial;
  tileBase = base;
  const layer = (z: number, touch = false) => {
    const el = document.createElement('div');
    el.style.cssText = `position:absolute;inset:0;overflow:hidden;z-index:${z};pointer-events:${touch ? 'auto' : 'none'}`;
    host.append(el);
    return el;
  };
  const sky = layer(0), canvasHost = layer(1, true);
  const halo = document.createElement('div');
  halo.style.cssText = 'position:absolute;left:50%;top:50%;border-radius:50%;transform:translate(-50%,-50%)';
  sky.append(halo);

  if (maplibre.getWorkerUrl() !== workerUrl) maplibre.setWorkerUrl(workerUrl);
  const size = () => ({ w: host.clientWidth || 360, h: host.clientHeight || 480 });
  const globeZoom = () => { const { w, h } = size(); return globeMath.zoomFor(Math.min(w, h) * 0.47, HOME['3d'].lat, h); };
  const flatZoom = () => { const { w, h } = size(); return Math.log2(Math.max(w * 0.9, h) / 512) + 0.02; };
  const home = () => HOME[state.view];
  // The flat map opens a little closer than its limit, which leaves most of Antarctica off screen.
  const homeZoom = () => (state.view === '3d' ? globeZoom() : flatZoom() + 0.25);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const map = new maplibre.Map({
    container: canvasHost,
    style: buildStyle(nameOf),
    center: [home().lon, home().lat],
    zoom: homeZoom(),
    minZoom: -2,
    maxZoom: MAX_ZOOM,
    maxPitch: 0,
    attributionControl: false,
    dragRotate: false,
    touchPitch: false,
    pitchWithRotate: false,
    fadeDuration: 150,
    trackResize: false, // done below, and not while the map sleeps
    pixelRatio: Math.min(2, window.devicePixelRatio || 1),
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();

  let ready = false;
  let gone = false;
  let flat = state.view === '2d' ? 1 : 0; // 0 is a globe, 1 is a flat map, between is the unroll
  let unroll = 0;
  let lastTouch = -Infinity;
  let flight: Flight | null = null;
  const touched = () => { lastTouch = performance.now(); };

  const applyFlat = () => {
    map.setProjection({ type: (flat <= 0 ? 'vertical-perspective' : flat >= 1 ? 'mercator' : ['vertical-perspective', 'mercator', flat]) as any });
    placeHalo();
  };
  const applyLimits = () => map.setMinZoom(state.view === '3d' ? globeZoom() - 0.35 : flatZoom() - 0.02);

  /** Keeps the soft light lined up with the edge of the globe. */
  function placeHalo() {
    const { w, h } = size();
    const r = globeMath.radius(map.getZoom(), map.getCenter().lat, h);
    const seen = flat < 1 && r < Math.hypot(w, h) / 2;
    halo.style.display = seen ? '' : 'none';
    if (!seen) return;
    halo.style.width = halo.style.height = `${r * 2.3}px`;
    halo.style.opacity = String(1 - flat);
  }

  function paint() {
    const { theme } = state;
    const c = linesFor(theme);
    const set = (id: string, name: any, value: any) => map.setPaintProperty(id, name, value);
    sky.style.background = theme.bg;
    halo.style.background = `radial-gradient(circle closest-side,${theme.accent}${theme.dark ? '8c' : '66'} 86%,${theme.accent}22 92%,transparent 100%)`;
    set('ocean', 'background-color', theme.ocean);
    // Full color from afar, a soft tint up close, where state and city names need to stay easy to read.
    const soft = (c: string) => mix(c, theme.land, 0.42);
    set('land', 'fill-color', byZoom(
      3.2, status(theme.visited, theme.wish, theme.land, c.both, mix(theme.visited, theme.land, 0.38)),
      5, status(soft(theme.visited), soft(theme.wish), theme.land, soft(c.both), mix(theme.visited, theme.land, 0.2)),
    ));
    set('state-fill', 'fill-color', byZoom(3.2, theme.visited, 5, mix(theme.visited, theme.land, 0.6)));
    set('lakes', 'fill-color', theme.ocean);
    set('coast', 'line-color', c.coast);
    set('borders', 'line-color', c.border);
    set('regions', 'line-color', c.region);
    set('us-states', 'line-color', c.region);
    set('selected', 'line-color', theme.ink);
    set('selected-state', 'line-color', theme.ink);
    set('small-places', 'circle-color', status(theme.visited, theme.wish, c.border, c.both));
    set('small-places', 'circle-stroke-color', theme.ocean);
    set('small-places', 'circle-stroke-width', status(1.2, 1.2, 0, 1.2));
    set('city-dots', 'circle-color', theme.ink);
    set('found-dot', 'circle-color', theme.accent);
    set('found-dot', 'circle-stroke-color', '#FFFFFF');
    const planned = (yes: any, no: any): any => ['case', ['get', 'planned'], yes, no];
    set('trip-glow', 'circle-color', planned(theme.wish, c.glow));
    set('trip-dots', 'circle-color', planned(theme.wish, '#FFFFFF'));
    set('trip-dots', 'circle-stroke-color', c.ring);
    for (const id of ['state-names', 'city-names', 'found-name', 'trip-names']) {
      set(id, 'text-color', theme.ink);
      set(id, 'text-halo-color', theme.ocean);
    }
    // On a filled country the name must stand out from the traveled or wish color, not from plain land.
    set('country-names', 'text-color', ['step', ['zoom'], status(c.onColor, c.onColor, theme.ink, '#08121F'), 3.9, theme.ink]);
    set('country-names', 'text-halo-color', ['step', ['zoom'], status(theme.visited, theme.wish, theme.ocean, c.both), 3.9, theme.ocean]);
  }

  const shown = new Map<string, Status | 'part'>();
  const statesShown = new Set<string>();
  function paintStatus() {
    const reached = flight?.reached;
    const on = new Set(reached || state.statusOf('us') !== 'visited' ? [] : state.states);
    for (const [, postal] of states) {
      const code = postal.toLowerCase();
      if (on.has(code) === statesShown.has(code)) continue;
      on.has(code) ? statesShown.add(code) : statesShown.delete(code);
      map.setFeatureState({ source: 'world', sourceLayer: 'states', id: code }, { on: on.has(code) });
    }
    for (const id of Object.keys(places)) {
      // Once you log states, those carry the full color and the rest of the country steps back.
      const own = id[0] === '~' ? '' : reached ? (reached.has(id) ? 'visited' : '') : state.statusOf(id);
      const next = id === 'us' && on.size ? 'part' : own;
      if ((shown.get(id) ?? '') === next) continue;
      shown.set(id, next);
      map.setFeatureState({ source: 'world', sourceLayer: 'land', id }, { status: next });
      map.setFeatureState({ source: 'labels', id }, { status: next });
    }
  }
  const fill = (id: string, features: Feature[]) => (map.getSource(id) as maplibre.GeoJSONSource).setData(collection(features));
  const paintPins = () => fill('pins', state.pins.map((p) => point(p.lon, p.lat, { id: p.id })));
  const paintTrips = () => { fill('trips', state.cities.map((c) => point(c.lon, c.lat, { name: c.name, planned: c.planned }))); paintNames(); };
  const paintNames = () => {
    const f = state.found;
    map.setFilter('city-names', cityFilter([f?.name ?? '', ...state.cities.map((c) => c.name)]));
    // The city you opened has its name above it already.
    const same = f ? state.cities.filter((c) => Math.abs(c.lon - f.lon) + Math.abs(c.lat - f.lat) < 0.2).map((c) => c.name) : [];
    map.setFilter('trip-names', ['!', ['in', ['get', 'name'], ['literal', same]]]);
  };
  const paintSelected = () => {
    map.setFilter('selected', ['==', ['get', 'key'], state.selected ?? '']);
    map.setFilter('selected-state', ['==', ['get', 'code'], state.selectedState ?? '']);
  };
  const paintFound = () => {
    const f = state.found;
    fill('found', f ? [point(f.lon, f.lat, { name: f.name })] : []);
    paintNames();
    map.setFilter('state-names', stateFilter(f?.name));
  };

  function setView(view: View) {
    const from = flat, to = view === '2d' ? 1 : 0;
    const z0 = map.getZoom(), c0 = map.getCenter();
    const wasHome = z0 < (view === '2d' ? globeZoom() : flatZoom()) + 0.6;
    const z1 = wasHome ? homeZoom() : Math.max(z0, homeZoom());
    map.setMinZoom(-2);
    map.stop();
    cancelAnimationFrame(unroll);
    const start = performance.now();
    const step = () => {
      if (gone) return;
      const k = calm ? 1 : Math.min(1, (performance.now() - start) / UNROLL_MS);
      const e = k * k * (3 - 2 * k);
      flat = from + (to - from) * e;
      map.jumpTo({ center: [c0.lng, c0.lat + ((wasHome ? home().lat : c0.lat) - c0.lat) * e], zoom: z0 + (z1 - z0) * e });
      applyFlat();
      if (k < 1) unroll = requestAnimationFrame(step);
      else applyLimits();
    };
    touched();
    step();
  }

  map.on('load', () => {
    if (gone) return;
    ready = true;
    applyFlat();
    applyLimits();
    touched();
    lastTouch -= SPIN_DELAY - 1200;
  });
  // Colors go on as soon as the style exists, so the globe never flashes in the wrong color.
  map.once('style.load', () => {
    if (gone) return;
    paint();
    paintStatus();
    paintPins();
    paintTrips();
    paintSelected();
    paintFound();
    placeHalo();
  });
  for (const e of ['dragstart', 'zoomstart'] as const) map.on(e, (ev: any) => { if (ev.originalEvent) touched(); });
  map.on('move', placeHalo);
  map.on('click', (e) => {
    if (!ready || flight) return;
    touched();
    const near = (r: number): any => [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
    const distance = (f: any) => { const p = map.project(f.geometry.coordinates); return Math.hypot(p.x - e.point.x, p.y - e.point.y); };
    const closest = (id: string, r: number) => map.queryRenderedFeatures(near(r), { layers: [id] }).sort((a, b) => distance(a) - distance(b))[0];
    const pin = closest('pins', 12);
    if (pin) return events.onPin(String(pin.properties.id));
    const zoom = map.getZoom();
    const listed = (fs: maplibre.MapGeoJSONFeature[]) => fs.map((f) => String(f.properties.key)).filter((k) => k[0] !== '~').sort((a, b) => places[a][3] - places[b][3])[0];
    const key = closest('small-places', 9)?.properties.key
      ?? listed(map.queryRenderedFeatures(e.point, { layers: ['land'] }))
      ?? listed(map.queryRenderedFeatures(near(10), { layers: ['land'] }));
    if (!key) return;
    const city = zoom >= 2.9 && closest('trip-dots', 12) || (zoom >= 3.4 && closest('city-dots', 9)
      || map.queryRenderedFeatures(e.point, { layers: zoom >= 3.4 ? ['trip-names', 'city-names'] : ['trip-names'] })[0]);
    if (city) {
      const [lon, lat] = (city.geometry as any).coordinates;
      const home = listed(map.queryRenderedFeatures(map.project([lon, lat]), { layers: ['land'] })) ?? key;
      return events.onCity({ name: String(city.properties.name), key: String(home), lon, lat });
    }
    const inState = key === 'us' && zoom >= 2.3 && map.queryRenderedFeatures(e.point, { layers: ['state-fill'] })[0];
    if (inState) events.onState(String(inState.properties.code));
    else events.onPick(String(key), nameOf(String(key)));
  });
  for (const id of ['land', 'pins']) {
    map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
  }

  let last = size();
  const resizer = new ResizeObserver(() => {
    const now = size();
    if (now.w === last.w && now.h === last.h) return;
    last = now;
    map.resize();
    flight?.resize();
    if (!ready) return;
    applyLimits();
    placeHalo();
  });
  resizer.observe(host);

  let spin = 0;
  let before = performance.now();
  const spinStep = (now: number) => {
    spin = requestAnimationFrame(spinStep);
    const dt = Math.min(0.1, (now - before) / 1000);
    before = now;
    if (!ready || flight || state.paused || flat > 0 || map.isMoving() || now - lastTouch < SPIN_DELAY) return;
    // Slower when zoomed in, so the view drifts instead of racing past. Eases in over 1.5 seconds.
    const ease = Math.min(1, (now - lastTouch - SPIN_DELAY) / 1500);
    const speed = SPIN_SPEED * ease * Math.min(1, 2 ** (globeZoom() - map.getZoom()));
    const c = map.getCenter();
    map.jumpTo({ center: [c.lng + speed * dt, c.lat] });
  };
  if (!calm) spin = requestAnimationFrame(spinStep);

  const fly = (lon: number, lat: number, zoom: number) => { touched(); map.flyTo({ center: [lon, lat], zoom, essential: true }); };
  const zoomFor = ([west, south, east, north]: Box) => {
    const { w, h } = size();
    const mid = Math.cos((((south + north) / 2) * Math.PI) / 180);
    const fit = Math.log2(Math.min(w / Math.max(east - west, 0.05), (h * mid) / Math.max(north - south, 0.05)) * (360 / 512)) - 0.35;
    return Math.max(homeZoom(), Math.min(8, fit));
  };

  return {
    update(next) {
      const old = state;
      state = { ...state, ...next };
      if (!map.getLayer('land')) { flat = state.view === '2d' ? 1 : 0; return; }
      if (state.theme !== old.theme) paint();
      if (state.statusOf !== old.statusOf || state.states !== old.states) paintStatus();
      if (state.cities !== old.cities) paintTrips();
      if (state.pins !== old.pins) paintPins();
      if (state.selected !== old.selected || state.selectedState !== old.selectedState) paintSelected();
      if (state.found !== old.found) paintFound();
      if (state.view !== old.view) setView(state.view);
    },
    flyToCountry(key) {
      const p = places[key];
      if (p) fly((p[4][0] + p[4][2]) / 2, (p[4][1] + p[4][3]) / 2, zoomFor(p[4]));
    },
    flyToBox: (lon, lat, box) => fly(lon, lat, zoomFor(box)),
    flyToPoint: (lon, lat) => fly(lon, lat, 7),
    zoomBy(factor) {
      touched();
      map.easeTo({ zoom: map.getZoom() + Math.log2(factor) });
    },
    reset() {
      touched();
      map.easeTo({ center: [home().lon, home().lat], zoom: homeZoom(), duration: 700 });
    },
    play(film) {
      const quiet = ['trip-glow', 'trip-dots', 'trip-names', 'pins', 'city-dots', 'city-names', 'found-dot', 'found-name', 'small-places'];
      const show = (on: boolean) => quiet.forEach((id) => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'));
      const spot = (s: Film['end']): [number, number] => [s.lon ?? places[s.key]?.[1] ?? 0, s.lat ?? places[s.key]?.[2] ?? 0];
      let over = false;
      const begin = () => {
        if (over || gone) return;
        map.stop();
        map.setMinZoom(-2);
        show(false);
        flight = new Flight({
          map, film, host, theme: () => state.theme, color: linesFor(state.theme), homeZoom: globeZoom(),
          places: film.stops.map(spot), end: spot(film.end),
          onReach: paintStatus,
          radius: () => globeMath.radius(map.getZoom(), map.getCenter().lat, size().h),
        });
        paintStatus();
        flight.start();
      };
      // The flat map first rolls back into a globe.
      ready ? setTimeout(begin, flat > 0 ? UNROLL_MS + 100 : 0) : map.once('load', begin);
      return {
        stop() {
          if (over) return;
          over = true;
          const was = flight;
          flight = null;
          was?.destroy();
          if (gone || !was) return;
          show(true);
          paintStatus();
          applyLimits();
          touched();
          map.easeTo({ center: [home().lon, home().lat], zoom: homeZoom(), duration: 700 });
        },
      };
    },
    sleep() {
      cancelAnimationFrame(spin);
      cancelAnimationFrame(unroll);
      resizer.disconnect();
      map.stop();
    },
    wake(next, heard) {
      if (map.painter.context.gl.isContextLost()) return false;
      events = heard;
      const turned = next.view !== state.view;
      state = { ...state, view: next.view };
      this.update(next);
      resizer.observe(host);
      const now = size();
      if (now.w !== last.w || now.h !== last.h) { last = now; map.resize(); }
      if (ready) {
        cancelAnimationFrame(unroll);
        map.stop();
        map.setMinZoom(-2);
        const to = state.view === '2d' ? 1 : 0;
        if (turned || flat !== to) { flat = to; applyFlat(); }
        map.jumpTo({ center: [home().lon, home().lat], zoom: homeZoom() });
        applyLimits();
        placeHalo();
      }
      lastTouch = performance.now() - SPIN_DELAY + 1200;
      before = performance.now();
      if (!calm) spin = requestAnimationFrame(spinStep);
      return true;
    },
    destroy() {
      gone = true;
      flight?.destroy();
      cancelAnimationFrame(spin);
      cancelAnimationFrame(unroll);
      resizer.disconnect();
      map.remove();
      host.replaceChildren();
    },
  };
}

export interface PinMap {
  show(pins: { lon: number; lat: number; name?: string; color: string }[]): void;
  zoomBy(factor: number): void;
  destroy(): void;
}
/** The flat world for the pin game: borders, but not a single name. */
export function createPinMap(host: HTMLElement, theme: AppTheme, onPick: (lon: number, lat: number) => void, base: string, workerUrl: string): PinMap {
  tileBase = base;
  if (maplibre.getWorkerUrl() !== workerUrl) maplibre.setWorkerUrl(workerUrl);
  const c = linesFor(theme);
  const color: Record<string, object> = {
    land: { 'fill-color': theme.land }, lakes: { 'fill-color': theme.ocean }, coast: { 'line-color': c.coast }, borders: { 'line-color': c.border },
    pins: { 'circle-radius': 8, 'circle-color': ['get', 'color'], 'circle-stroke-width': 2.5, 'circle-stroke-color': '#FFFFFF' },
    'found-name': { 'text-color': theme.ink, 'text-halo-color': theme.ocean },
  };
  const style = buildStyle(() => '');
  style.projection = { type: 'mercator' };
  style.layers = style.layers.filter((l) => color[l.id]).map((l) => ({ ...l, ...(l.id === 'found-name' && { source: 'pins' }), paint: { ...l.paint, ...color[l.id] } }) as maplibre.LayerSpecification);
  // The whole world fits side to side, and every phone can zoom in equally far.
  const whole = () => Math.log2((host.clientWidth || 340) / 512);
  const map = new maplibre.Map({
    container: host, style, center: [11, 22], zoom: whole(), minZoom: -2, maxPitch: 0, attributionControl: false, dragRotate: false, touchPitch: false, pitchWithRotate: false,
    doubleClickZoom: false, fadeDuration: 0, pixelRatio: Math.min(2, window.devicePixelRatio || 1),
    transformConstrain: (center, zoom) => ({ center: new maplibre.LngLat(center.lng, Math.max(-65, Math.min(78, center.lat))), zoom: Math.max(whole(), Math.min(whole() + Math.log2(5), zoom)) }),
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.getCanvas().style.cursor = 'crosshair';
  map.on('click', (e) => { const at = e.lngLat.wrap(); onPick(at.lng, at.lat); });
  let pins: Feature[] = [];
  const paint = () => (map.getSource('pins') as maplibre.GeoJSONSource | undefined)?.setData(collection(pins));
  map.once('style.load', paint);
  const resizer = new ResizeObserver(() => map.resize());
  resizer.observe(host);
  return {
    show(next) { pins = next.map((p) => point(p.lon, p.lat, { name: p.name ?? '', color: p.color })); paint(); },
    zoomBy: (factor) => { map.easeTo({ zoom: map.getZoom() + Math.log2(factor) }); },
    destroy() { resizer.disconnect(); map.remove(); host.replaceChildren(); },
  };
}
