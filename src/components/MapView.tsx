import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Highcharts from '../lib/highcharts-setup';
import worldMap from '@highcharts/map-collection/custom/world.topo.json';
import worldHi from '@highcharts/map-collection/custom/world-highres.topo.json';
import { useStore, themeOf, countryName, COUNTRIES, tripsOf, SANS } from '../lib/store';
import { api } from '../lib/backend';
import { centerOf, features, keyOf } from './games/geo';
import { TripSheet, tripSummary } from './TripSheet';
import { landmarkById } from '../lib/landmarks';
import { feedback } from '../lib/feedback';
import { Globe3D, type GlobeControl } from './Globe3D';
import { PALESTINE_FEATURE } from '../lib/palestine';

/** Landmark coordinates [lat, lon] for the globe pins. */
const LM_POS: Record<string, [number, number]> = {
  eiffel: [48.858, 2.294], colosseum: [41.89, 12.492], pisa: [43.723, 10.396], trevi: [41.901, 12.483], sagrada: [41.404, 2.174],
  alhambra: [37.176, -3.588], bigben: [51.5, -0.124], stonehenge: [51.179, -1.826], acropolis: [37.972, 23.726], santorini: [36.4, 25.43],
  neuschwanstein: [47.558, 10.75], matterhorn: [45.976, 7.658], hagia: [41.008, 28.98], cappadocia: [38.643, 34.83], bluelagoon: [63.88, -22.449],
  greatwall: [40.432, 116.57], tajmahal: [27.175, 78.042], fuji: [35.361, 138.727], fushimi: [34.967, 135.773], angkor: [13.412, 103.867],
  halong: [20.91, 107.18], petra: [30.328, 35.444], burj: [25.197, 55.274], badshahi: [31.588, 74.31], nativity: [31.704, 35.207],
  everest: [27.988, 86.925], borobudur: [-7.608, 110.204], pyramids: [29.979, 31.134], valleykings: [25.74, 32.602], kilimanjaro: [-3.068, 37.356],
  serengeti: [-2.333, 34.833], victoria: [-17.925, 25.857], tablemtn: [-33.963, 18.41], jemaa: [31.626, -7.989], yellowstone: [44.428, -110.588],
  grandcanyon: [36.107, -112.113], liberty: [40.689, -74.045], goldengate: [37.82, -122.478], niagara: [43.096, -79.038], chichen: [20.684, -88.568],
  machu: [-13.163, -72.545], christ: [-22.952, -43.211], iguazu: [-25.695, -54.437], galapagos: [-0.953, -90.966], uyuni: [-20.134, -67.489],
  arenal: [10.463, -84.703], opera: [-33.857, 151.215], reef: [-18.287, 147.7], uluru: [-25.345, 131.036], milford: [-44.671, 167.926],
};

type Mode = '2d' | '3d';
// Larger countries always labeled; others labeled once you mark them
const BIG = new Set(['us','ca','mx','br','ar','pe','co','ru','cn','in','au','kz','dz','cd','sa','ly','sd','ir','mn','id','eg','za','ng','et','tr','fr','es','de','gb','jp','gl','ve','bo','cl','ma','pk','ua','se','no','fi','th','af','ao','ml','ne','td','tz','ke','mz','na','bw','mg']);

export function MapView() {
  const s = useStore();
  const t = themeOf(s.theme);
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<Highcharts.Chart | null>(null);
  const [mode, setMode] = useState<Mode>('3d');
  const [picked, setPicked] = useState<{ code: string; name: string } | null>(null);
  const [tripCode, setTripCode] = useState<string | null>(null);
  const [lm, setLm] = useState<string | null>(null);
  const [showLm, setShowLm] = useState(true);
  const [showVis, setShowVis] = useState(true);
  const [showWish, setShowWish] = useState(true);
  // Countries only count as colored when their layer is switched on
  const isVis = (k: string) => showVis && s.visited.includes(k);
  const isWish = (k: string) => showWish && !s.visited.includes(k) && s.wish.includes(k);
  const lmObj = lm ? landmarkById(lm) : undefined;
  const landmarkPoints = () => (s.landmarks ?? []).map(id => landmarkById(id)).filter(Boolean)
    .map(l => { const p = LM_POS[l!.id]; return p ? { id: l!.id, name: l!.name, lat: p[0], lon: p[1] } : null; }).filter(Boolean);
  const labelPoints = () => mode !== '3d' ? [] : features().map(f => keyOf(f)).filter(Boolean)
    .map(k => {
      const c = centerOf(k); if (!(c.area >= 0)) return null;
      const small = c.area < 2; const tiny = c.area < 0.15;
      // Bigger countries get priority when names would collide (lower labelrank wins)
      return { name: countryName(k), lat: c.lat, lon: c.lon, labelrank: tiny ? 3 : small ? 2 : 1,
        dataLabels: { style: { fontSize: tiny ? '7px' : small ? '8px' : '10px' } } };
    }).filter(Boolean)
    .sort((a: any, b: any) => a.labelrank - b.labelrank);

  const rotRef = useRef<[number, number]>([-30, -25]);
  const pausedRef = useRef(false);
  pausedRef.current = !!picked;

  const buildData = () => {
    const src: any = mode === '2d' ? worldHi : worldMap;
    const keys: string[] = Object.values(src.objects ?? {}).flatMap((o: any) => o.geometries ?? []).map((g: any) => g.properties?.['hc-key']).filter(Boolean);
    return Array.from(new Set(keys)).map(k => {
      const vis = isVis(k), wish = isWish(k);
      return { 'hc-key': k, color: vis ? t.visited : wish ? t.wish : t.land, marked: vis || wish };
    });
  };

  // Highcharts draws the 2D map; the 3D globe is its own canvas (Globe3D)
  useEffect(() => {
    if (!ref.current || mode !== '2d') return;
    const chart = Highcharts.mapChart(ref.current, {
      chart: { map: (mode === '2d' ? worldHi : worldMap) as any, backgroundColor: 'transparent', margin: 0, spacing: [0, 0, 0, 0], animation: false, style: { fontFamily: SANS } },
      title: { text: undefined }, credits: { enabled: false }, legend: { enabled: false },
      mapNavigation: { enabled: mode === '2d', enableButtons: mode === '2d', enableMouseWheelZoom: true, enableTouchZoom: true,
        buttonOptions: { align: 'right', verticalAlign: 'top', x: -8, y: 8, theme: { fill: t.surface, stroke: t.line, r: 8, style: { color: t.ink } } as any } },
      mapView: { projection: { name: 'Miller' }, padding: 4 },
      tooltip: { enabled: false },
      plotOptions: { series: { animation: false, enableMouseTracking: true } },
      series: [
        {
          // Latitude/longitude grid every 15°, drawn in true projection
          type: 'mapline', name: 'Graticule', enableMouseTracking: false, zIndex: 0, color: t.line, lineWidth: 0.6, nullColor: t.line,
          data: [
            ...Array.from({ length: 24 }, (_, i) => ({ geometry: { type: 'LineString', coordinates: Array.from({ length: 37 }, (_, k) => [-180 + i * 15, -90 + k * 5]) } })),
            ...Array.from({ length: 11 }, (_, i) => ({ geometry: { type: 'LineString', coordinates: Array.from({ length: 73 }, (_, k) => [-180 + k * 5, -75 + i * 15]) } })),
          ],
        } as any,
        {
          type: 'map', name: 'Countries', joinBy: 'hc-key', data: buildData(), nullColor: t.land,
          borderColor: t.bg, borderWidth: 0.6, zIndex: 1, allAreas: true, nullInteraction: true, cursor: 'pointer',
          dataLabels: {
            enabled: mode === '2d', allowOverlap: false, crop: true, padding: 0,
            formatter: function (this: any) { return this.point.name; },
            style: { fontSize: '10px', fontWeight: '600', color: t.ink, textOutline: `2px ${t.land}` },
          },
          states: { hover: { brightness: 0.12, borderColor: t.ink }, inactive: { opacity: 1 } },
          point: { events: { click: function (this: any) { feedback('tap'); setLm(null); setPicked({ code: this['hc-key'], name: this.name }); } } },
        } as any,
        {
          // Palestine (Gaza + West Bank), drawn on top of the base map
          type: 'map', name: 'Palestine', mapData: [PALESTINE_FEATURE], joinBy: 'hc-key', zIndex: 2, cursor: 'pointer',
          data: [{ 'hc-key': 'ps', color: isVis('ps') ? t.visited : isWish('ps') ? t.wish : t.land, marked: isVis('ps') || isWish('ps') }],
          borderColor: t.bg, borderWidth: 0.6,
          dataLabels: { enabled: false },
          states: { hover: { brightness: 0.12, borderColor: t.ink }, inactive: { opacity: 1 } },
          point: { events: { click: function () { feedback('tap'); setLm(null); setPicked({ code: 'ps', name: 'Palestine' }); } } },
        } as any,
        {
          type: 'mappoint', name: 'Landmarks', zIndex: 5, cursor: 'pointer',
          data: landmarkPoints(),
          marker: { symbol: 'circle', radius: 5, lineWidth: 2, lineColor: '#FFFFFF', fillColor: '#FFC93C' },
          dataLabels: { enabled: false },
          states: { hover: { marker: { radius: 8 } } },
          point: { events: { click: function (this: any) { setLm(this.options.id); } } },
          visible: showLm,
        } as any,
        {
          // 3D country names: lightweight label points that ride along with the rotation
          type: 'mappoint', name: 'Labels', zIndex: 4, enableMouseTracking: false, data: labelPoints(),
          marker: { enabled: false, states: { hover: { enabled: false } } },
          dataLabels: { enabled: true, format: '{point.name}', allowOverlap: false, crop: true, padding: 0, y: 6,
            style: { fontSize: '10px', fontWeight: '600', color: t.ink, textOutline: `2px ${t.land}`, pointerEvents: 'none' } },
        } as any,
      ],
    } as any);
    chartRef.current = chart;
    return () => { chart.destroy(); chartRef.current = null; };
  }, [mode, s.theme]);

  // Update colors in place when lists change (no rebuild, no flicker)
  useEffect(() => {
    const ser = chartRef.current?.series.find(x => x.name === 'Countries');
    ser?.setData(buildData() as any, true, false, false);
    chartRef.current?.series.find(x => x.name === 'Labels')?.setData(labelPoints() as any, true, false, false);
    const ps = chartRef.current?.series.find(x => x.name === 'Palestine');
    ps?.setData([{ 'hc-key': 'ps', color: isVis('ps') ? t.visited : isWish('ps') ? t.wish : t.land }] as any, true, false, false);
  }, [s.visited, s.wish, showVis, showWish]);
  useEffect(() => {
    const ser = chartRef.current?.series.find(x => x.name === 'Landmarks');
    ser?.setData(landmarkPoints() as any, false, false, false);
    ser?.setVisible(showLm, false);
    chartRef.current?.redraw(false);
  }, [s.landmarks, showLm]);

  const globe = useRef<GlobeControl | null>(null);
  const colorOf = useCallback((k: string) => (isVis(k) ? t.visited : isWish(k) ? t.wish : t.land), [s.visited, s.wish, t, showVis, showWish]);
  const globePins = useMemo(() => (landmarkPoints() as any[]).map(p => ({ id: p.id, lat: p.lat, lon: p.lon })), [s.landmarks]);

  const mark = (kind: 'visited' | 'wish' | 'none') => {
    if (!picked) return;
    void api.places.mark(picked.code, kind);
    feedback(kind === 'none' ? 'tap' : 'success');
    setPicked(null);
  };
  const pct = Math.round((s.visited.length / 195) * 100);
  const [q, setQ] = useState('');
  const qq = q.trim().toLowerCase();
  const hits = qq ? COUNTRIES.filter(c => c.name.toLowerCase().includes(qq))
    .sort((a, b) => (a.name.toLowerCase().startsWith(qq) ? 0 : 1) - (b.name.toLowerCase().startsWith(qq) ? 0 : 1)).slice(0, 5) : [];
  const flyTo = (code: string, name: string) => {
    setQ(''); setPicked({ code, name });
    const c = centerOf(code);
    if (mode === '3d') {
      globe.current?.flyTo(c.lon, c.lat);
    } else {
      (chartRef.current as any)?.mapView?.setView([c.lon, c.lat], 3);
    }
    const pt: any = chartRef.current?.series.find(x => x.name === 'Countries')?.points.find((p: any) => p['hc-key'] === code);
    if (pt) { pt.setState?.('hover'); setTimeout(() => pt?.setState?.(''), 1400); }
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, position: 'relative' }}>
      {tripCode && <TripSheet code={tripCode} onClose={() => setTripCode(null)} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 16px 8px' }}>
        <div style={{ fontSize: 13, color: t.muted }}>
          <span style={{ color: t.ink, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{s.visited.length}</span> countries · {pct}% of the world
        </div>
        <div role="tablist" style={{ display: 'flex', border: `1px solid ${t.line}`, borderRadius: 999, overflow: 'hidden' }}>
          {(['2d', '3d'] as Mode[]).map(m => (
            <button key={m} onClick={() => setMode(m)} style={{ border: 0, padding: '6px 14px', fontSize: 13, fontWeight: 600, background: mode === m ? t.accent : 'transparent', color: mode === m ? t.accentInk : t.ink, cursor: 'pointer' }}>{m.toUpperCase()}</button>
          ))}
        </div>
      </div>
      <div style={{ position: 'relative', padding: '0 16px 6px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, height: 38, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, padding: '0 12px' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Search countries</span>
          <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && hits[0]) flyTo(hits[0].code, hits[0].name); }} placeholder="Find a country" style={{ flex: 1, border: 0, outline: 'none', background: 'transparent', color: t.ink, fontSize: 14 }} />
          {q && <button onClick={() => setQ('')} aria-label="Clear search" style={{ border: 0, background: 'none', color: t.muted, cursor: 'pointer', padding: 0, fontSize: 16 }}>×</button>}
        </label>
        {hits.length > 0 && (
          <div style={{ position: 'absolute', left: 16, right: 16, top: 42, zIndex: 20, background: t.surface, border: `1px solid ${t.line}`, borderRadius: 12, overflow: 'hidden', boxShadow: '0 12px 28px rgba(0,0,0,.4)' }}>
            {hits.map(c => (
              <button key={c.code} onClick={() => flyTo(c.code, c.name)} style={{ display: 'flex', justifyContent: 'space-between', width: '100%', padding: '10px 12px', border: 0, borderTop: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontSize: 14, cursor: 'pointer', textAlign: 'left' }}>
                <span>{c.name}</span>
                <span style={{ fontSize: 12, color: s.visited.includes(c.code) ? t.visited : s.wish.includes(c.code) ? t.wish : t.muted }}>
                  {s.visited.includes(c.code) ? 'Traveled' : s.wish.includes(c.code) ? 'Wants to go' : c.continent}
                </span>
              </button>
            ))}
          </div>
        )}
        {qq && hits.length === 0 && <div style={{ fontSize: 12, color: t.muted, padding: '6px 2px 0' }}>No country matches "{q}"</div>}
      </div>
      <div style={{ flex: 1, minHeight: 0, position: 'relative', background: mode === '2d' ? t.ocean : 'transparent', touchAction: 'none', } as React.CSSProperties}>
        {mode === '3d'
          ? <Globe3D t={t} colorOf={colorOf} pins={globePins} showPins={showLm} paused={!!picked} control={globe}
              onPick={(k, n) => { feedback('tap'); setLm(null); setPicked({ code: k, name: n }); }}
              onPin={id => { feedback('tap'); setPicked(null); setLm(id); }} />
          : <div ref={ref} style={{ position: 'absolute', inset: 0 }} />}
        <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, display: 'flex', alignItems: 'flex-end', gap: 8, zIndex: 3 }}>
          {/* Stacked so the middle stays clear for the + button */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
            <Toggle t={t} c={t.visited} l="Traveled" on={showVis} onClick={() => { feedback('tap'); setShowVis(v => !v); }} />
            <Toggle t={t} c={t.wish} l="Wants to go" on={showWish} onClick={() => { feedback('tap'); setShowWish(v => !v); }} />
          </div>
          <span style={{ flex: 1 }} />
          <Toggle t={t} c="#FFC93C" l="Landmarks" round on={showLm} onClick={() => { feedback('tap'); setShowLm(v => !v); }} />
        </div>
        {mode === '3d' && (
          <div style={{ position: 'absolute', right: 12, top: 10, display: 'flex', flexDirection: 'column', gap: 6, zIndex: 3 }}>
            {[['+', 1.6, 'Zoom in'], ['−', 1 / 1.6, 'Zoom out']].map(([l, f, a]) => (
              <button key={a as string} onClick={() => globe.current?.zoomBy(f as number)} aria-label={a as string} style={{ width: 36, height: 36, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 20, fontWeight: 700, cursor: 'pointer', lineHeight: 1 }}>{l}</button>
            ))}
            <button onClick={() => globe.current?.reset()} aria-label="Show whole globe" style={{ width: 36, height: 36, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16" /></svg>
            </button>
          </div>
        )}
      </div>
      {lmObj && !picked && (
        <div style={{ margin: '0 12px 8px', padding: 14, background: t.surface, border: '1px solid #FFC93C', borderRadius: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ width: 38, height: 38, borderRadius: 12, background: '#FFC93C', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2A1E00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></svg>
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, color: t.ink }}>{lmObj.name}</div>
            <div style={{ fontSize: 12, color: t.muted }}>{lmObj.place}, {countryName(lmObj.country)}{lmObj.wonder ? ' · New 7 Wonder' : ''}</div>
          </div>
          <button onClick={() => setLm(null)} aria-label="Close" style={{ border: 0, background: 'none', color: t.muted, cursor: 'pointer', fontSize: 20, padding: 4 }}>×</button>
        </div>
      )}
      {picked && (
        <div style={{ margin: '0 12px 8px', padding: 14, background: t.surface, border: `1px solid ${t.line}`, borderRadius: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, color: t.ink }}>{picked.name || countryName(picked.code)}</div>
              {tripsOf(s, picked.code).length > 0 && <div style={{ fontSize: 12, color: t.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tripSummary(tripsOf(s, picked.code))}</div>}
            </div>
            <button onClick={() => { setTripCode(picked.code); setPicked(null); }} style={{ flexShrink: 0, border: 0, background: 'none', color: t.visited, fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: 0 }}>
              {tripsOf(s, picked.code).length ? 'Trip details' : 'Add trip details'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn t={t} on={s.visited.includes(picked.code)} onClick={() => mark('visited')}>Traveled</Btn>
            <Btn t={t} on={s.wish.includes(picked.code)} onClick={() => mark('wish')}>Wants to go</Btn>
            <Btn t={t} on={false} onClick={() => mark('none')}>Clear</Btn>
          </div>
        </div>
      )}
    </div>
  );
}
/** Map layer switch: tap to show or hide that color on the map. */
const Toggle = ({ t, c, l, on, round, onClick }: { t: any; c: string; l: string; on: boolean; round?: boolean; onClick: () => void }) => (
  <button onClick={onClick} aria-pressed={on} aria-label={`${on ? 'Hide' : 'Show'} ${l.toLowerCase()} on map`}
    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 10px', borderRadius: 999, cursor: 'pointer', fontSize: 12, fontWeight: 600,
      border: `1px solid ${on ? c : t.line}`, background: t.surface, color: on ? t.ink : t.muted, transition: 'all 150ms' }}>
    <span style={{ width: 10, height: 10, borderRadius: round ? '50%' : 3, background: on ? c : 'transparent', border: `1.5px solid ${c}` }} />
    <span style={{ textDecoration: on ? 'none' : 'line-through' }}>{l}</span>
  </button>
);
const Legend = ({ c, l }: { c: string; l: string }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: c }} />{l}</span>
);
const Btn = ({ t, on, onClick, children }: any) => (
  <button onClick={onClick} style={{ flex: 1, padding: '9px 6px', borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer', border: `1px solid ${on ? t.accent : t.line}`, background: on ? t.accent : 'transparent', color: on ? t.accentInk : t.ink }}>{children}</button>
);
