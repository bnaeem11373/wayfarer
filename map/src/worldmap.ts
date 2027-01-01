/**
 * The world map: one engine for the 3D globe and the flat 2D map, in the clean and realistic looks.
 * It knows nothing about React. MapScreen.tsx creates it once and calls update() when something changes.
 */
import * as maplibre from 'maplibre-gl';
import type { Feature, FeatureCollection, Position } from 'geojson';
import { borderLines, lines, ringsOf } from './borders';
import { paletteFor, type AppTheme, type Look, type MapPalette } from './palettes';

export type View = '2d' | '3d';
export type Status = 'visited' | 'wish' | '';
export interface Pin { id: string; lat: number; lon: number }

/** Country facts, supplied by the app. */
export interface WorldData {
  countries: Feature[];
  /** Land that is not a country in the app, such as disputed islands. Drawn, never tappable. */
  otherLand: Feature[];
  keyOf(f: Feature): string;
  nameOf(key: string): string;
  centerOf(key: string): { lon: number; lat: number; area: number };
  countryAt(lon: number, lat: number): string | null | undefined;
  citiesOf(key: string): { name: string; lat: number; lon: number }[];
  regionsOf(key: string): Promise<Position[][] | null>;
  usStates: FeatureCollection;
}

export interface MapState {
  theme: AppTheme;
  look: Look;
  view: View;
  statusOf(key: string): Status;
  pins: Pin[];
  selected: string | null;
  /** Stops the slow spin, for example while a country card is open. */
  paused: boolean;
}

export interface WorldMap {
  update(next: Partial<MapState>): void;
  flyTo(key: string): void;
  zoomBy(factor: number): void;
  reset(): void;
  destroy(): void;
}

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
const HOME = { '3d': { lon: 15, lat: 18 }, '2d': { lon: 12, lat: 30 } };
const MAX_ZOOM = 8;
const DETAIL_ZOOM = 3;
const SPIN_DELAY = 7000;
const SPIN_SPEED = 4.5; // degrees a second for the whole globe
const UNROLL_MS = 900;
// The first name only carries the weight: the map reads it from the name, then uses the phone's own font.
const FONT = ['Map Semibold', 'ui-rounded', 'system-ui', 'sans-serif'];
const FONT_SMALL = ['Map Medium', 'ui-rounded', 'system-ui', 'sans-serif'];
const STARS =
  'radial-gradient(1px 1px at 22px 34px,#fff9,#0000),radial-gradient(1px 1px at 118px 92px,#fff7,#0000),radial-gradient(1.4px 1.4px at 74px 158px,#fffb,#0000),' +
  'radial-gradient(1px 1px at 176px 22px,#fff6,#0000),radial-gradient(1px 1px at 158px 186px,#fff8,#0000),radial-gradient(1px 1px at 40px 112px,#fff5,#0000)';

const point = (lon: number, lat: number, properties: object): Feature => ({
  type: 'Feature', properties, geometry: { type: 'Point', coordinates: [lon, lat] },
});
const collection = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features });
const status = (visited: any, wish: any, none: any): any => [
  'match', ['coalesce', ['feature-state', 'status'], ''], 'visited', visited, 'wish', wish, none,
];

function graticule(): FeatureCollection {
  const out: Position[][] = [];
  for (let lon = -180; lon < 180; lon += 30) out.push(Array.from({ length: 33 }, (_, i) => [lon, -80 + i * 5]));
  for (let lat = -60; lat <= 60; lat += 30) out.push(Array.from({ length: 73 }, (_, i) => [-180 + i * 5, lat]));
  return lines(out);
}

function buildStyle(data: WorldData, assets: string): maplibre.StyleSpecification {
  const seen = new Set<string>();
  const labels: Feature[] = [];
  for (const f of data.countries) {
    const key = data.keyOf(f);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const c = data.centerOf(key);
    if (c.area >= 0) labels.push(point(c.lon, c.lat, { key, name: data.nameOf(key), area: c.area }));
  }
  const shapes = data.countries
    .filter((f) => data.keyOf(f) && f.geometry)
    .map((f) => ({ type: 'Feature' as const, properties: { key: data.keyOf(f), area: data.centerOf(data.keyOf(f)).area }, geometry: f.geometry }));
  const states = (data.usStates.features ?? []).flatMap((f) => {
    const lon = Number(f.properties?.longitude), lat = Number(f.properties?.latitude);
    return Number.isFinite(lon) && Number.isFinite(lat) ? [point(lon, lat, { name: f.properties!.name })] : [];
  });
  const geojson = (d: FeatureCollection, more = {}): any => ({ type: 'geojson', data: d, tolerance: 0.2, maxzoom: 7, ...more });
  const imagery = (set: string): any => ({
    type: 'raster', tiles: [`${assets}map-tiles/${set}/{z}/{x}/{y}.webp`], tileSize: 512, maxzoom: 4,
  });
  const text = (size: any, more = {}): any => ({
    'text-field': ['get', 'name'], 'text-font': FONT_SMALL, 'text-size': size, 'text-padding': 3, 'text-max-width': 8, ...more,
  });
  const fadeIn = (from: number, to: number, max = 1): any => ['interpolate', ['linear'], ['zoom'], from, 0, to, max];
  const round: any = { 'line-join': 'round', 'line-cap': 'round' };
  const isArea = (min: number): any => ['>=', ['get', 'area'], min];

  return {
    version: 8,
    projection: { type: 'vertical-perspective' },
    sources: {
      satellite: imagery('satellite'),
      terrain: imagery('terrain'),
      graticule: geojson(graticule()),
      'other-land': geojson(collection(data.otherLand.filter((f) => f.geometry))),
      countries: geojson(collection(shapes), { promoteId: 'key' }),
      borders: geojson(borderLines([...data.countries, ...data.otherLand], (f) => data.keyOf(f) === 'ps')),
      regions: geojson(EMPTY),
      labels: geojson(collection(labels), { promoteId: 'key' }),
      states: geojson(collection(states)),
      cities: geojson(EMPTY),
      pins: geojson(EMPTY),
    },
    layers: [
      { id: 'ocean', type: 'background' },
      { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } },
      { id: 'terrain', type: 'raster', source: 'terrain', layout: { visibility: 'none' } },
      { id: 'graticule', type: 'line', source: 'graticule', paint: { 'line-width': 0.6, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.28, 4, 0] } },
      { id: 'other-land', type: 'fill', source: 'other-land' },
      { id: 'countries', type: 'fill', source: 'countries' },
      { id: 'regions', type: 'line', source: 'regions', minzoom: DETAIL_ZOOM, layout: round, paint: { 'line-width': 0.8, 'line-opacity': fadeIn(DETAIL_ZOOM, DETAIL_ZOOM + 0.7) } },
      { id: 'coast', type: 'line', source: 'borders', filter: ['==', ['get', 'kind'], 'coast'], layout: round, paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 3, 0.9, 7, 1.4] } },
      { id: 'borders', type: 'line', source: 'borders', filter: ['==', ['get', 'kind'], 'border'], layout: round, paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 3, 1, 7, 1.8] } },
      // Traveled and wish countries get an edge in their own color, strongest over the realistic imagery.
      { id: 'marked', type: 'line', source: 'countries', layout: round, paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.8, 4, 1.8], 'line-opacity': status(0.95, 0.95, 0) } },
      { id: 'selected', type: 'line', source: 'countries', filter: ['==', ['get', 'key'], ''], layout: round, paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 1.8, 4, 3] } },
      // Places too small to see from far away still get a dot, so a trip to Malta shows up.
      { id: 'small-places', type: 'circle', source: 'labels', filter: ['<', ['get', 'area'], 0.15], maxzoom: 6, paint: { 'circle-radius': status(4, 4, 1.6), 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 5, 1, 6, 0], 'circle-pitch-alignment': 'map' } },
      { id: 'city-dots', type: 'circle', source: 'cities', minzoom: DETAIL_ZOOM, paint: { 'circle-radius': 2.4, 'circle-opacity': fadeIn(DETAIL_ZOOM, DETAIL_ZOOM + 0.6) } },
      { id: 'city-names', type: 'symbol', source: 'cities', minzoom: DETAIL_ZOOM + 0.3, layout: text(11, { 'text-variable-anchor': ['bottom', 'top', 'left', 'right'], 'text-radial-offset': 0.5, 'text-justify': 'auto', 'symbol-sort-key': ['get', 'order'] }), paint: { 'text-halo-width': 1.3 } },
      { id: 'state-names', type: 'symbol', source: 'states', minzoom: 3.5, layout: text(11), paint: { 'text-halo-width': 1.3, 'text-opacity': 0.85 } },
      {
        id: 'country-names', type: 'symbol', source: 'labels',
        filter: ['step', ['zoom'], isArea(60), 1.2, isArea(22), 1.9, isArea(7), 2.7, isArea(1.5), 3.5, isArea(0.15), 4.5, true] as any,
        layout: text(
          ['interpolate', ['linear'], ['zoom'], 0.5, ['interpolate', ['linear'], ['get', 'area'], 20, 10, 800, 13.5], 4, ['interpolate', ['linear'], ['get', 'area'], 1, 12, 300, 18]],
          { 'text-font': FONT, 'text-padding': 5, 'symbol-sort-key': ['-', 0, ['get', 'area']] },
        ),
        paint: { 'text-halo-width': 1.5 },
      },
      { id: 'pins', type: 'circle', source: 'pins', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3.2, 4, 7], 'circle-color': '#FFC93C', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 1, 1.3, 4, 2], 'circle-stroke-color': '#FFFFFF' } },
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
  data: WorldData,
  initial: MapState,
  events: { onPick(key: string, name: string): void; onPin(id: string): void },
  assets: string,
  workerUrl: string,
): WorldMap {
  let state = initial;
  let palette: MapPalette = paletteFor(state.theme, state.look);
  const layer = (z: number) => {
    const el = document.createElement('div');
    el.style.cssText = `position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:${z}`;
    host.append(el);
    return el;
  };
  const sky = layer(0);
  const halo = document.createElement('div');
  const canvasHost = layer(1);
  canvasHost.style.pointerEvents = 'auto';
  const shadeHost = layer(2);
  const shade = document.createElement('div');
  for (const el of [halo, shade]) el.style.cssText = 'position:absolute;left:50%;top:50%;border-radius:50%;transform:translate(-50%,-50%)';
  sky.append(halo);
  shadeHost.append(shade);

  if (maplibre.getWorkerUrl() !== workerUrl) maplibre.setWorkerUrl(workerUrl);
  const size = () => ({ w: host.clientWidth || 360, h: host.clientHeight || 480 });
  const globeZoom = () => { const { w, h } = size(); return globeMath.zoomFor(Math.min(w, h) * 0.47, HOME['3d'].lat, h); };
  const flatZoom = () => { const { w, h } = size(); return Math.log2(Math.max(w * 0.9, h) / 512) + 0.02; };
  const home = () => HOME[state.view];
  // The flat map opens a little closer than its limit, which leaves most of Antarctica off screen.
  const homeZoom = () => (state.view === '3d' ? globeZoom() : flatZoom() + 0.25);

  const map = new maplibre.Map({
    container: canvasHost,
    style: buildStyle(data, assets),
    center: [home().lon, home().lat],
    zoom: homeZoom(),
    minZoom: -2,
    maxZoom: MAX_ZOOM,
    maxPitch: 0,
    attributionControl: false,
    dragRotate: false,
    touchPitch: false,
    pitchWithRotate: false,
    renderWorldCopies: true,
    fadeDuration: 200,
    pixelRatio: Math.min(2, window.devicePixelRatio || 1),
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();

  let ready = false;
  let gone = false;
  let flat = state.view === '2d' ? 1 : 0; // 0 is a globe, 1 is a flat map, between is the unroll
  let unroll = 0;
  let lastTouch = -Infinity;
  const touched = () => { lastTouch = performance.now(); };

  const applyFlat = () => {
    const type: any = flat <= 0 ? 'vertical-perspective' : flat >= 1 ? 'mercator' : ['vertical-perspective', 'mercator', flat];
    map.setProjection({ type });
    placeGlobe();
  };
  const applyLimits = () => map.setMinZoom(state.view === '3d' ? globeZoom() - 0.35 : flatZoom() - 0.02);

  /** Keeps the glow and the soft edge shadow lined up with the globe. */
  function placeGlobe() {
    const { w, h } = size();
    const r = globeMath.radius(map.getZoom(), map.getCenter().lat, h);
    const far = Math.max(0, Math.min(1, 1.9 - r / (Math.min(w, h) * 0.5))) * (1 - flat);
    halo.style.width = halo.style.height = `${r * 2.5}px`;
    shade.style.width = shade.style.height = `${r * 2 + 1}px`;
    halo.style.opacity = String(1 - flat);
    shade.style.opacity = String(far);
  }

  function paint() {
    const { theme } = state;
    palette = paletteFor(theme, state.look);
    const p = palette;
    const real = p.imagery;
    const set = (id: string, name: any, value: any) => map.setPaintProperty(id, name, value);
    sky.style.background = theme.dark ? `${STARS},radial-gradient(circle at 50% 50%,${p.ocean}66,${theme.bg} 75%)` : `radial-gradient(circle at 50% 50%,#fff,${theme.bg} 75%)`;
    sky.style.backgroundSize = theme.dark ? '200px 200px,200px 200px,200px 200px,200px 200px,200px 200px,200px 200px,100% 100%' : '';
    halo.style.background = `radial-gradient(circle closest-side,${p.glow}${theme.dark ? '9c' : '80'} 79%,${p.glow}2e 86%,transparent 100%)`;
    shade.style.background = theme.dark
      ? `radial-gradient(circle at 42% 38%,rgba(255,255,255,0.07),transparent 45%),radial-gradient(circle closest-side,transparent 62%,${theme.bg}99 100%)`
      : 'radial-gradient(circle at 42% 38%,rgba(255,255,255,0.22),transparent 45%),radial-gradient(circle closest-side,transparent 66%,rgba(20,50,70,0.2) 100%)';

    set('ocean', 'background-color', p.ocean);
    for (const id of ['satellite', 'terrain']) {
      const on = real?.set === id;
      map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
      if (!on) continue;
      set(id, 'raster-opacity', real.opacity);
      set(id, 'raster-saturation', real.saturation);
      set(id, 'raster-hue-rotate', real.hue);
      set(id, 'raster-brightness-min', real.min);
      set(id, 'raster-brightness-max', real.max);
      set(id, 'raster-contrast', real.contrast);
    }
    set('graticule', 'line-color', p.coast);
    set('other-land', 'fill-color', p.land);
    set('other-land', 'fill-opacity', real ? 0 : 1);
    set('countries', 'fill-color', status(theme.visited, theme.wish, p.land));
    set('countries', 'fill-opacity', real ? status(p.tint, p.tint, 0) : 1);
    set('coast', 'line-color', p.coast);
    set('borders', 'line-color', p.border);
    set('regions', 'line-color', p.region);
    set('marked', 'line-color', status(theme.visited, theme.wish, p.border));
    set('marked', 'line-width', ['interpolate', ['linear'], ['zoom'], 0, real ? 0.9 : 0, 4, real ? 1.8 : 0]);
    set('selected', 'line-color', theme.ink);
    set('small-places', 'circle-color', status(theme.visited, theme.wish, p.coast));
    set('small-places', 'circle-stroke-color', p.halo);
    set('small-places', 'circle-stroke-width', status(1.2, 1.2, 0));
    set('city-dots', 'circle-color', p.label);
    for (const id of ['country-names', 'state-names', 'city-names']) {
      set(id, 'text-color', p.label);
      set(id, 'text-halo-color', p.halo);
    }
    markLabels();
  }

  /** On a filled country the name must contrast with the traveled or wish color, not with plain land. */
  function markLabels() {
    const { theme } = state;
    const onColor = theme.dark ? '#08121F' : '#FFFFFF';
    const halo = (c: string) => (theme.dark ? `${c}CC` : `${c}E6`);
    map.setPaintProperty('country-names', 'text-color', status(onColor, onColor, palette.label));
    map.setPaintProperty('country-names', 'text-halo-color', status(halo(theme.visited), halo(theme.wish), palette.halo));
  }

  const shown = new Map<string, Status>();
  function paintStatus() {
    for (const f of data.countries) {
      const id = data.keyOf(f);
      if (!id) continue;
      const next = state.statusOf(id);
      if (shown.get(id) === next) continue;
      shown.set(id, next);
      for (const source of ['countries', 'labels']) map.setFeatureState({ source, id }, { status: next });
    }
  }
  const source = (id: string) => map.getSource(id) as maplibre.GeoJSONSource | undefined;
  const paintPins = () => source('pins')?.setData(collection(state.pins.map((p) => point(p.lon, p.lat, { id: p.id }))));
  const paintSelected = () => map.setFilter('selected', ['==', ['get', 'key'], state.selected ?? '']);

  /** Loads states and cities for the country in the middle of the screen once it is close enough. */
  let detail = '';
  function loadDetail() {
    const { lng, lat } = map.getCenter();
    const key = map.getZoom() >= DETAIL_ZOOM - 0.2 ? (data.countryAt(((((lng + 180) % 360) + 360) % 360) - 180, lat) || detail) : '';
    if (key === detail) return;
    detail = key;
    source('cities')?.setData(collection(key ? data.citiesOf(key).map((c, order) => point(c.lon, c.lat, { name: c.name, order })) : []));
    if (!key) return void source('regions')?.setData(EMPTY);
    const rings = key === 'us'
      ? Promise.resolve(data.usStates.features.flatMap((f) => ringsOf(f.geometry)))
      : data.regionsOf(key);
    rings.then((r) => { if (!gone && detail === key) source('regions')?.setData(r ? lines(r) : EMPTY); }).catch(() => {});
  }

  function setView(view: View) {
    const from = flat, to = view === '2d' ? 1 : 0;
    const z0 = map.getZoom(), c0 = map.getCenter();
    const wasHome = z0 < (view === '2d' ? globeZoom() : flatZoom()) + 0.6;
    const z1 = wasHome ? homeZoom() : Math.max(z0, homeZoom());
    map.setMinZoom(-2);
    map.stop();
    cancelAnimationFrame(unroll);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    const step = () => {
      if (gone) return;
      const k = still ? 1 : Math.min(1, (performance.now() - start) / UNROLL_MS);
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
    paint();
    paintStatus();
    paintPins();
    paintSelected();
    applyFlat();
    applyLimits();
    loadDetail();
  });
  for (const e of ['dragstart', 'zoomstart'] as const) map.on(e, (ev: any) => { if (ev.originalEvent) touched(); });
  map.on('move', placeGlobe);
  map.on('moveend', () => { if (ready) loadDetail(); });
  map.on('click', (e) => {
    if (!ready) return;
    touched();
    const near = (r: number): any => [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
    const pin = map.queryRenderedFeatures(near(12), { layers: ['pins'] })[0];
    if (pin) return events.onPin(String(pin.properties.id));
    const small = map.queryRenderedFeatures(near(9), { layers: ['small-places'] })[0];
    const hit = small ?? map.queryRenderedFeatures(e.point, { layers: ['countries'] })[0]
      ?? map.queryRenderedFeatures(near(10), { layers: ['countries'] }).sort((a, b) => a.properties.area - b.properties.area)[0];
    const key = hit?.properties.key;
    if (key) events.onPick(String(key), data.nameOf(String(key)));
  });
  for (const id of ['countries', 'pins']) {
    map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
  }

  const resizer = new ResizeObserver(() => {
    map.resize();
    if (!ready) return;
    applyLimits();
    placeGlobe();
  });
  resizer.observe(host);

  let spin = 0;
  let before = performance.now();
  const spinStep = (now: number) => {
    spin = requestAnimationFrame(spinStep);
    const dt = Math.min(0.1, (now - before) / 1000);
    before = now;
    if (!ready || state.paused || flat > 0 || map.isMoving() || now - lastTouch < SPIN_DELAY) return;
    // Slower when zoomed in, so the view drifts instead of racing past. Eases in over 1.5 seconds.
    const ease = Math.min(1, (now - lastTouch - SPIN_DELAY) / 1500);
    const speed = SPIN_SPEED * ease * Math.min(1, 2 ** (globeZoom() - map.getZoom()));
    const c = map.getCenter();
    map.jumpTo({ center: [c.lng + speed * dt, c.lat] });
  };
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) spin = requestAnimationFrame(spinStep);

  return {
    update(next) {
      const old = state;
      state = { ...state, ...next };
      if (!ready) { if (state.view !== old.view) flat = state.view === '2d' ? 1 : 0; return; }
      if (state.theme !== old.theme || state.look !== old.look) paint();
      if (state.statusOf !== old.statusOf) paintStatus();
      if (state.pins !== old.pins) paintPins();
      if (state.selected !== old.selected) paintSelected();
      if (state.view !== old.view) setView(state.view);
    },
    flyTo(key) {
      touched();
      const c = data.centerOf(key);
      const zoom = Math.max(homeZoom(), 2, Math.min(5.5, Math.log2(300 / Math.sqrt(Math.max(c.area, 0.2)) / 3.4)));
      map.flyTo({ center: [c.lon, c.lat], zoom, essential: true });
    },
    zoomBy(factor) {
      touched();
      map.easeTo({ zoom: map.getZoom() + Math.log2(factor) });
    },
    reset() {
      touched();
      map.easeTo({ center: [home().lon, home().lat], zoom: homeZoom(), duration: 700 });
    },
    destroy() {
      gone = true;
      cancelAnimationFrame(spin);
      cancelAnimationFrame(unroll);
      resizer.disconnect();
      map.remove();
      host.replaceChildren();
    },
  };
}
