/** The two maps of the matches: a country to recognize, and a world without names to drop a pin on. */
import type * as ReactTypes from 'react';
import type { Shape } from './countries';
import { BASE, WORKER } from './files';
import type { AppTheme } from './palettes';
import type { PinMap } from './worldmap';

export interface Guess { lon: number; lat: number; name?: string; color: string }
interface Props { kind: 'outline' | 'pin'; target?: string; pins?: Guess[]; onPick?(lon: number, lat: number): void; t: AppTheme }

/** One country as a picture, in the shape you know from a flat map. */
export function outline(shape: Shape) {
  const rings = shape.geometry.coordinates.flat();
  // A country on both sides of the date line, such as Russia or Fiji, is drawn in one piece.
  const lons = rings.flat().map(([lon]) => lon), split = Math.max(...lons) - Math.min(...lons) > 300;
  const flat = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (Math.max(-84, Math.min(84, lat)) * Math.PI) / 360 * 0.8)) * 180) / Math.PI / 0.8;
  const drawn = rings.map((r) => r.map(([lon, lat]) => [split && lon < 0 ? lon + 360 : lon, -flat(lat)]));
  const xs = drawn.flat().map((p) => p[0]), ys = drawn.flat().map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y, k = 1000 / Math.max(w, h);
  return { width: w * k, height: h * k, d: drawn.map((r) => `M${r.map(([a, b]) => `${((a - x) * k).toFixed(1)} ${((b - y) * k).toFixed(1)}`).join('L')}Z`).join('') };
}

export function makeGameMap(React: typeof ReactTypes, shapeOf: (key: string) => Shape | undefined) {
  const { useEffect, useMemo, useRef, useState } = React;
  function Outline({ target, t }: { target: string; t: AppTheme }) {
    const pic = useMemo(() => { const s = shapeOf(target); return s && outline(s); }, [target]);
    return pic ? (
      <svg viewBox={`0 0 ${pic.width} ${pic.height}`} role="img" aria-label="Mystery country" style={{ position: 'absolute', inset: 16, width: 'calc(100% - 32px)', height: 'calc(100% - 32px)', overflow: 'visible' }}>
        <path d={pic.d} fill={t.visited} fillRule="evenodd" stroke={t.ink} strokeWidth={1.8} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
    ) : null;
  }
  function Pins({ pins, onPick, t }: { pins: Guess[]; onPick?: Props['onPick']; t: AppTheme }) {
    const host = useRef<HTMLDivElement>(null), map = useRef<PinMap | null>(null);
    const [failed, setFailed] = useState(false);
    const now = useRef({ pins, onPick, t });
    now.current = { pins, onPick, t };
    useEffect(() => {
      let gone = false;
      import('./worldmap').then(({ createPinMap }) => {
        if (gone || !host.current) return;
        map.current = createPinMap(host.current, now.current.t, (lon, lat) => now.current.onPick?.(lon, lat), BASE, WORKER);
        map.current.show(now.current.pins);
      }).catch((error) => { console.error('The pin map could not start', error); if (!gone) setFailed(true); });
      return () => { gone = true; map.current?.destroy(); map.current = null; };
    }, [t.id]);
    useEffect(() => map.current?.show(pins), [JSON.stringify(pins)]);
    const zoom: ReactTypes.CSSProperties = { width: 36, height: 36, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0, fontSize: 20, fontWeight: 700, lineHeight: 1 };
    return (
      <div style={{ position: 'absolute', inset: 0, borderRadius: 14, overflow: 'hidden', background: t.ocean, touchAction: 'none' }}>
        <div ref={host} style={{ position: 'absolute', inset: 0 }} />
        {failed && <div role="alert" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center', color: t.ink, fontSize: 14 }}>The map could not load. Check your connection.</div>}
        <div style={{ position: 'absolute', right: 8, bottom: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomBy(2)} style={zoom}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomBy(0.5)} style={zoom}>−</button>
        </div>
      </div>
    );
  }
  return function GameMap({ kind, target, pins, onPick, t }: Props) {
    return kind === 'outline' ? <Outline target={target ?? ''} t={t} /> : <Pins pins={pins ?? []} onPick={onPick} t={t} />;
  };
}
