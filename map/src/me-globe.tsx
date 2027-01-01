/** The globe behind your photo: it turns by itself, lights up where you have been, and spins with your finger. */
import type * as ReactTypes from 'react';
import { ownShapes, otherShapes } from './countries';
import { linesFor, mix, type AppTheme } from './palettes';
import world from './world.json';

const RAD = Math.PI / 180;
const middle = world.places as unknown as Record<string, [name: string, lon: number, lat: number, area: number, box: number[]]>;
interface Land { key: string; rings: Float32Array[]; at: [number, number, number]; wide: number; area: number }

const onBall = (lon: number, lat: number): [number, number, number] => {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)];
};
let lands: Land[] | undefined;
/** The outlines, with fewer points than the map has: here a country is at most a thumb wide. Big ones first, so that small ones inside them stay on top. */
const allLands = () => lands ??= [...ownShapes(), ...otherShapes()].map((s): Land => {
  const key = s.properties['hc-key'], place = middle[key], box = place?.[4];
  const rings = s.geometry.coordinates.map(([outer]) => {
    const kept: number[] = [];
    let last: [number, number] | null = null;
    for (const p of outer) if (!last || Math.hypot((p[0] - last[0]) * Math.cos(p[1] * RAD), p[1] - last[1]) > 0.35) { kept.push(...onBall(p[0], p[1])); last = p; }
    return new Float32Array(kept);
  }).filter((r) => r.length >= 9);
  return { key, rings, at: place ? onBall(place[1], place[2]) : [0, 0, 0], wide: box ? (box[2] - box[0]) * Math.cos(((box[1] + box[3]) / 2) * RAD) * RAD : 0, area: place?.[3] ?? 0 };
}).sort((a, b) => b.area - a.area);

/** Turns the globe so that most of your countries face you. */
function faceOf(visited: string[]) {
  let x = 0, y = 0, z = 0;
  for (const code of visited) if (middle[code]) { const p = onBall(middle[code][1], middle[code][2]); x += p[0]; y += p[1]; z += p[2]; }
  if (!x && !z) return { lon: 15, lat: 0 };
  // What you look at is above the middle, because the photo is below it.
  return { lon: Math.atan2(x, z) / RAD, lat: Math.max(-30, Math.min(6, Math.atan2(y, Math.hypot(x, z)) / RAD - 42)) };
}

/** The glow reaches this far above the globe's own space. */
const ABOVE = 26;
interface Props { visited: string[]; t: AppTheme; radius: number; height: number; /** Your photo in front of it: no names behind that. */ photo: { y: number; size: number }; onOpen(): void }
export function makeMeGlobe(React: typeof ReactTypes, nameOf: (key: string) => string) {
  const { useEffect, useRef } = React;
  return function MeGlobe({ visited, t, radius: r, height: room, photo, onOpen }: Props) {
    const height = room + ABOVE;
    const canvas = useRef<HTMLCanvasElement>(null), turn = useRef<{ lon: number; lat: number } | null>(null);
    const hand = useRef({ on: false, x: 0, moved: false, speed: 0 }), redraw = useRef(() => {});
    const been = visited.join();
    useEffect(() => {
      const el = canvas.current!, g = el.getContext('2d');
      if (!g || r <= 0) return;
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const look = turn.current ??= faceOf(visited), mine = new Set(visited), lines = linesFor(t);
      const names = allLands().filter((l) => mine.has(l.key) && l.wide > 0).map((land) => ({ land, text: land.key === 'us' ? 'USA' : nameOf(land.key), show: 0, width: 0 }));
      const font = '700 11px Inter, system-ui, sans-serif';
      let w = 0, pale: CanvasGradient, sea: CanvasGradient;
      const top = 14 + ABOVE, measure = () => {
        const ratio = Math.min(2, devicePixelRatio || 1);
        w = el.clientWidth;
        el.width = Math.round(w * ratio); el.height = Math.round(height * ratio);
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        const cx = w / 2, cy = top + r;
        pale = g.createRadialGradient(cx, cy, r * 0.96, cx, cy, r + 26);
        pale.addColorStop(0, `${t.accent}${t.dark ? '8C' : '59'}`); pale.addColorStop(0.35, `${t.accent}33`); pale.addColorStop(1, `${t.accent}00`);
        sea = g.createRadialGradient(cx, cy - r * 0.5, r * 0.1, cx, cy, r);
        sea.addColorStop(0, t.dark ? mix(t.accent, t.ocean, 0.16) : t.ocean); sea.addColorStop(1, t.ocean);
        g.font = font;
        for (const n of names) n.width = g.measureText(n.text).width;
      };
      const draw = (step: number) => {
        const cx = w / 2, cy = top + r, sl = Math.sin(look.lon * RAD), cl = Math.cos(look.lon * RAD), st = Math.sin(look.lat * RAD), ct = Math.cos(look.lat * RAD);
        g.clearRect(0, 0, w, height);
        g.fillStyle = pale; g.beginPath(); g.arc(cx, cy, r + 26, 0, 7); g.fill();
        g.fillStyle = sea; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
        g.lineJoin = 'round'; g.lineWidth = 0.6; g.strokeStyle = lines.coast;
        for (const land of allLands()) {
          g.beginPath();
          let any = false;
          for (const ring of land.rings) {
            let seen = false;
            for (let i = 0; i < ring.length && !seen; i += 3) seen = st * ring[i + 1] + ct * (ring[i] * sl + ring[i + 2] * cl) > 0;
            if (!seen) continue;
            any = true;
            for (let i = 0; i < ring.length; i += 3) {
              const a = ring[i], b = ring[i + 1], c = ring[i + 2], deep = a * sl + c * cl;
              let x = a * cl - c * sl, y = ct * b - st * deep;
              // What is behind the edge goes onto the edge.
              if (st * b + ct * deep < 0) { const k = 1 / (Math.hypot(x, y) || 1); x *= k; y *= k; }
              i ? g.lineTo(cx + x * r, cy - y * r) : g.moveTo(cx + x * r, cy - y * r);
            }
            g.closePath();
          }
          const lit = mine.has(land.key);
          if (any) { g.fillStyle = lit ? t.visited : t.land; g.fill(); g.stroke(); }
          // A place too small to see still gets its light.
          if (lit && land.wide * r < 4 && land.area) {
            const deep = land.at[0] * sl + land.at[2] * cl;
            if (st * land.at[1] + ct * deep > 0.05) { g.fillStyle = t.visited; g.beginPath(); g.arc(cx + (land.at[0] * cl - land.at[2] * sl) * r, cy - (ct * land.at[1] - st * deep) * r, 2.2, 0, 7); g.fill(); }
          }
        }
        g.strokeStyle = `${t.accent}B3`; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
        g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3;
        const taken: [number, number, number][] = [];
        for (const n of names) {
          const [a, b, c] = n.land.at, deep = a * sl + c * cl, x = cx + (a * cl - c * sl) * r, y = cy - (ct * b - st * deep) * r;
          const fits = st * b + ct * deep > 0.5 && n.land.wide * r * 1.5 > n.width && y < height * 0.49 && !(Math.abs(x - cx) < (photo.size + n.width) / 2 + 6 && Math.abs(y - photo.y - ABOVE) < photo.size / 2 + 12) && !taken.some(([x2, y2, w2]) => Math.abs(x - x2) < (n.width + w2) / 2 + 6 && Math.abs(y - y2) < 15);
          if (fits) taken.push([x, y, n.width]);
          n.show = Math.max(0, Math.min(1, n.show + (fits ? step : -step)));
          if (!n.show) continue;
          g.globalAlpha = n.show; g.strokeStyle = t.visited; g.strokeText(n.text, x, y); g.fillStyle = lines.onColor; g.fillText(n.text, x, y); g.globalAlpha = 1;
        }
      };
      measure(); draw(1);
      redraw.current = () => draw(1);
      const watch = new ResizeObserver(() => { measure(); draw(1); });
      watch.observe(el);
      let frame = 0, last = performance.now();
      const go = (now: number) => {
        frame = requestAnimationFrame(go);
        const ms = now - last;
        if (ms < 30) return; // about 30 pictures a second is smooth at this speed
        last = now;
        const h = hand.current;
        if (!h.on) { h.speed *= Math.exp(-ms / 420); look.lon += h.speed * Math.min(ms, 60) - Math.min(ms, 60) * 0.0032; }
        draw(Math.min(1, ms / 260));
      };
      if (!calm) frame = requestAnimationFrame(go);
      return () => { cancelAnimationFrame(frame); watch.disconnect(); };
    }, [been, t, r, height, photo.y, photo.size]);
    return (
      <button type="button" aria-label={`Open my map, ${visited.length} ${visited.length === 1 ? 'country' : 'countries'}`}
        onPointerDown={(e) => { hand.current = { on: true, x: e.clientX, moved: false, speed: 0 }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const h = hand.current, by = e.clientX - h.x;
          if (!h.on || !turn.current || (!h.moved && Math.abs(by) < 6)) return;
          h.moved = true; h.x = e.clientX; h.speed = -(by / r / RAD) / 16; turn.current.lon -= by / r / RAD;
          redraw.current();
        }}
        onPointerUp={() => { hand.current.on = false; }} onPointerCancel={() => { hand.current.on = false; }}
        onClick={(e) => { if (e.detail && hand.current.moved) return; onOpen(); }}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, width: '100%', height: room, padding: 0, border: 0, background: 'none', cursor: 'grab', touchAction: 'pan-y', transform: 'none', WebkitTapHighlightColor: 'transparent' }}>
        <canvas ref={canvas} aria-hidden style={{ position: 'absolute', left: 0, top: -ABOVE, pointerEvents: 'none', display: 'block', width: '100%', height, WebkitMaskImage: 'linear-gradient(#000 48%, transparent 97%)', maskImage: 'linear-gradient(#000 48%, transparent 97%)' }} />
      </button>
    );
  };
}
