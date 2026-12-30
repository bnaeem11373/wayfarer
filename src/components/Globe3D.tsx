import { useEffect, useRef } from 'react';
import type { Theme } from '../lib/store';
import { countryName } from '../lib/store';
import { centerOf, features, keyOf } from './games/geo';

/**
 * Hand-drawn 3D globe on a canvas (orthographic projection).
 * Always a perfect circle that fits its box, full 360° spin, tilt to the poles,
 * eased drag + momentum + gentle auto-spin, country names, tap to pick.
 */
export interface GlobeControl { flyTo: (lon: number, lat: number) => void; zoomBy: (f: number) => void; reset: () => void }
interface Pin { id: string; lat: number; lon: number }

const RAD = Math.PI / 180;
type Ring = [number, number][];
interface Country { key: string; name: string; rings: Ring[]; area: number; c: { lon: number; lat: number } }

/** Where the sun is overhead right now, so the night shade stays on the dark side. */
function sunNow() {
  const d = new Date();
  const day = (d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000;
  const lat = -23.44 * Math.cos(((360 / 365) * (day + 10)) * RAD);
  let lon = 180 - (d.getUTCHours() + d.getUTCMinutes() / 60) * 15;
  lon = ((lon + 540) % 360) - 180;
  return { lon, lat };
}

let COUNTRIES: Country[] | null = null;
function loadCountries(): Country[] {
  if (COUNTRIES) return COUNTRIES;
  const list: Country[] = [];
  for (const f of features()) {
    const key = keyOf(f); const g = f?.geometry; if (!key || !g) continue;
    const polys: Ring[][] = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    const rings = polys.map(p => p[0]).filter(r => r && r.length > 2);
    if (!rings.length) continue;
    const c = centerOf(key);
    list.push({ key, name: countryName(key), rings, area: c.area, c });
  }
  // Palestine last so it draws on top and wins taps
  list.sort((a, b) => (a.key === 'ps' ? 1 : 0) - (b.key === 'ps' ? 1 : 0));
  COUNTRIES = list;
  return list;
}

export function Globe3D({ t, colorOf, onPick, onPin, pins, showPins, paused, control }: {
  t: Theme;
  colorOf: (key: string) => string;
  onPick: (key: string, name: string) => void;
  onPin: (id: string) => void;
  pins: Pin[]; showPins: boolean;
  paused: boolean;
  control: React.MutableRefObject<GlobeControl | null>;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const cvs = useRef<HTMLCanvasElement>(null);
  // Live values read by the animation loop without restarting it
  const live = useRef({ t, colorOf, onPick, onPin, pins, showPins, paused });
  live.current = { t, colorOf, onPick, onPin, pins, showPins, paused };
  const dirty = useRef(true);
  useEffect(() => { dirty.current = true; }, [t, colorOf, pins, showPins]);

  useEffect(() => {
    const canvas = cvs.current!, box = wrap.current!;
    const ctx = canvas.getContext('2d')!;
    const countries = loadCountries();
    const byArea = [...countries].sort((a, b) => b.area - a.area);

    // View: the lon/lat at the center of the globe
    let lon0 = 20, lat0 = 20;
    let W = 0, H = 0, R = 0, baseR = 0, cx = 0, cy = 0, dpr = 1;
    let zoom = 1, zoomTarget = 1;
    const ZMIN = 1, ZMAX = 6;
    /** How much the screen shrinks this element (1 on a phone; <1 inside the preview's phone frame). */
    const scaleNow = () => { const r = box.getBoundingClientRect(); return box.offsetWidth ? r.width / box.offsetWidth : 1; };
    const paths = new Map<string, Path2D>();
    let pinSpots: { id: string; x: number; y: number }[] = [];
    let stars: { x: number; y: number; r: number; a: number }[] = [];
    const makeStars = () => {
      let s = 12345;
      const rnd = () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
      const n = Math.min(90, Math.max(28, Math.round((W * H) / 8500)));
      stars = Array.from({ length: n }, () => ({ x: rnd() * W, y: rnd() * H, r: 0.4 + rnd() * 1.15, a: 0.22 + rnd() * 0.6 }));
    };

    const resize = () => {
      // offsetWidth/Height are layout sizes, so the shrunk phone frame in the preview doesn't affect them
      dpr = Math.min(3, (window.devicePixelRatio || 1) * Math.max(1, scaleNow()));
      W = box.offsetWidth; H = box.offsetHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
      baseR = Math.max(10, Math.min(W, H) / 2 - 14); R = baseR * zoom; cx = W / 2; cy = H / 2;
      makeStars();
      dirty.current = true;
    };
    const ro = new ResizeObserver(resize); ro.observe(box); resize();
    window.addEventListener('resize', resize);

    // Projection. Returns [x, y, visible]. Hidden points are pushed onto the edge so shapes close cleanly.
    let sφ0 = 0, cφ0 = 1;
    const proj = (lon: number, lat: number): [number, number, boolean] => {
      const φ = lat * RAD, dλ = (lon - lon0) * RAD;
      const cφ = Math.cos(φ), sφ = Math.sin(φ), cdλ = Math.cos(dλ);
      let x = cφ * Math.sin(dλ), y = cφ0 * sφ - sφ0 * cφ * cdλ;
      const cosc = sφ0 * sφ + cφ0 * cφ * cdλ;
      if (cosc < 0) { const l = Math.hypot(x, y) || 1; x /= l; y /= l; }
      return [cx + R * x, cy - R * y, cosc >= 0];
    };
    const projOpen = (lon: number, lat: number): [number, number] => {
      const φ = lat * RAD, dλ = (lon - lon0) * RAD;
      const cφ = Math.cos(φ), sφ = Math.sin(φ), cdλ = Math.cos(dλ);
      const x = cφ * Math.sin(dλ), y = cφ0 * sφ - sφ0 * cφ * cdλ;
      return [cx + R * x, cy - R * y];
    };

    const draw = () => {
      const { t: th, colorOf: col, pins: ps, showPins: sp } = live.current;
      sφ0 = Math.sin(lat0 * RAD); cφ0 = Math.cos(lat0 * RAD);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (th.dark) {
        ctx.fillStyle = '#F4F7FF';
        for (const s of stars) {
          ctx.globalAlpha = s.a;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Glow + ocean disk
      ctx.save();
      ctx.shadowColor = `${th.accent}88`; ctx.shadowBlur = 28;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = th.ocean; ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();

      // Grid every 30°
      ctx.strokeStyle = th.line; ctx.lineWidth = 0.7; ctx.globalAlpha = 0.7;
      ctx.beginPath();
      const line = (pts: [number, number][]) => {
        let pen = false;
        for (const [lo, la] of pts) {
          const [x, y, v] = proj(lo, la);
          if (!v) { pen = false; continue; }
          if (pen) ctx.lineTo(x, y); else { ctx.moveTo(x, y); pen = true; }
        }
      };
      for (let lo = -180; lo < 180; lo += 30) line(Array.from({ length: 37 }, (_, k) => [lo, -90 + k * 5]));
      for (let la = -60; la <= 60; la += 30) line(Array.from({ length: 73 }, (_, k) => [-180 + k * 5, la]));
      ctx.stroke(); ctx.globalAlpha = 1;

      // Countries
      paths.clear();
      ctx.lineWidth = 0.6; ctx.strokeStyle = th.bg; ctx.lineJoin = 'round';
      for (const c of countries) {
        const p = new Path2D(); let any = false;
        for (const ring of c.rings) {
          let vis = false; const pts: [number, number, boolean][] = [];
          for (let i = 0; i < ring.length; i++) { const q = proj(ring[i][0], ring[i][1]); pts.push(q); if (q[2]) vis = true; }
          if (!vis) continue;
          any = true;
          // Where the shape goes behind the globe, follow the globe's edge (arc) instead of cutting a straight line across
          const ang = (q: [number, number, boolean]) => Math.atan2(q[1] - cy, q[0] - cx);
          p.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i <= pts.length; i++) {
            const a = pts[i - 1], b = pts[i % pts.length];
            if (!a[2] && !b[2]) {
              const a0 = ang(a), a1 = ang(b);
              let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
              p.arc(cx, cy, R, a0, a0 + d, d < 0);
            } else p.lineTo(b[0], b[1]);
          }
          p.closePath();
        }
        if (!any) continue;
        ctx.fillStyle = col(c.key); ctx.fill(p); ctx.stroke(p);
        paths.set(c.key, p);
      }

      // Night shade follows the real sun, so spinning the globe moves you into daylight
      const sun = sunNow();
      const [sx, sy] = projOpen(sun.lon, sun.lat);
      const night = ctx.createRadialGradient(sx, sy, R * 0.2, sx, sy, R * 1.45);
      night.addColorStop(0, 'rgba(255,255,255,0.07)');
      night.addColorStop(0.42, 'rgba(0,0,0,0)');
      night.addColorStop(1, th.dark ? 'rgba(0,0,0,0.5)' : 'rgba(8,16,32,0.16)');
      ctx.fillStyle = night;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

      // Shading on the edge for depth
      ctx.strokeStyle = `${th.ink}22`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R - 0.5, 0, Math.PI * 2); ctx.stroke();

      // Country names: biggest first, skip any that would overlap
      const taken: [number, number, number, number][] = [];
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      for (const c of byArea) {
        if (!paths.has(c.key)) continue;
        const φ = c.c.lat * RAD, dλ = (c.c.lon - lon0) * RAD;
        const cosc = sφ0 * Math.sin(φ) + cφ0 * Math.cos(φ) * Math.cos(dλ);
        if (cosc < 0.25) continue; // too close to the edge to read
        const [x, y] = proj(c.c.lon, c.c.lat);
        const size = c.area > 150 ? 11 : c.area > 20 ? 10 : c.area > 2 ? 9 : 8;
        ctx.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
        const w = ctx.measureText(c.name).width + 4, h = size + 3;
        const box2: [number, number, number, number] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
        if (taken.some(b => b[0] < box2[2] && b[2] > box2[0] && b[1] < box2[3] && b[3] > box2[1])) continue;
        taken.push(box2);
        ctx.globalAlpha = Math.min(1, (cosc - 0.25) * 3);
        ctx.lineWidth = 3; ctx.strokeStyle = th.land; ctx.strokeText(c.name, x, y);
        ctx.fillStyle = th.ink; ctx.fillText(c.name, x, y);
      }
      ctx.globalAlpha = 1;

      // Landmark pins
      pinSpots = [];
      if (sp) for (const pn of ps) {
        const [x, y, v] = proj(pn.lon, pn.lat); if (!v) continue;
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFC93C'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
        pinSpots.push({ id: pn.id, x, y });
      }
      ctx.restore();
    };

    // ---- Motion: eased drag, momentum, auto-spin, fly-to ----
    let drag: { x: number; y: number; sx: number; sy: number; moved: boolean } | null = null;
    let target = { lon: lon0, lat: lat0 };
    let vel = { lon: 0, lat: 0 };
    let lastMove = { x: 0, y: 0, t: 0 };
    let idleAt = performance.now() - 5000;
    let fly: { from: [number, number]; to: [number, number]; start: number } | null = null;
    const clampLat = (v: number) => Math.max(-85, Math.min(85, v));
    const norm = (v: number) => ((v + 540) % 360) - 180;
    const degPerPx = () => 90 / R; // dragging across the globe's radius turns it ~90°

    control.current = {
      flyTo: (lon, lat) => {
        const dl = norm(lon - lon0);
        fly = { from: [lon0, lat0], to: [lon0 + dl, clampLat(lat)], start: performance.now() };
        vel = { lon: 0, lat: 0 }; idleAt = performance.now() + 2500;
        if (zoomTarget < 2) zoomTarget = 2.2; // zoom in a bit on the searched country
      },
      zoomBy: f => { zoomTarget = Math.max(ZMIN, Math.min(ZMAX, zoomTarget * f)); idleAt = performance.now(); },
      reset: () => { zoomTarget = 1; },
    };

    let raf = 0, last = 0;
    const tick = (ts: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(40, last ? ts - last : 16); last = ts;
      const pl0 = lon0, pla0 = lat0;
      if (Math.abs(zoomTarget - zoom) > 0.0005) {
        zoom += (zoomTarget - zoom) * (1 - Math.pow(0.0001, dt / 1000 * 2.5));
        R = baseR * zoom; dirty.current = true;
      }
      if (fly) {
        const k = Math.min(1, (ts - fly.start) / 800), e = 1 - Math.pow(1 - k, 3);
        lon0 = fly.from[0] + (fly.to[0] - fly.from[0]) * e; lat0 = fly.from[1] + (fly.to[1] - fly.from[1]) * e;
        if (k >= 1) { fly = null; target = { lon: lon0, lat: lat0 }; }
      } else if (drag) {
        const k = 1 - Math.pow(0.0005, dt / 1000 * 6);
        lon0 += (target.lon - lon0) * k; lat0 += (target.lat - lat0) * k;
      } else if (Math.abs(vel.lon) + Math.abs(vel.lat) > 0.0004) {
        lon0 += vel.lon * dt; lat0 = clampLat(lat0 + vel.lat * dt);
        const f = Math.pow(0.004, dt / 1000); vel = { lon: vel.lon * f, lat: vel.lat * f };
        idleAt = ts;
      } else if (!live.current.paused && ts - idleAt > 7000) {
        // Resume spinning 7s after the last touch (zoomed in or not); ease in over 1.5s
        const ease = Math.min(1, (ts - idleAt - 7000) / 1500);
        lon0 += 0.006 * dt * ease; // about one turn a minute
      }
      if (lon0 > 540 || lon0 < -540) { const n = norm(lon0); target.lon += n - lon0; lon0 = n; }
      if (dirty.current || Math.abs(lon0 - pl0) > 0.001 || Math.abs(lat0 - pla0) > 0.001) { dirty.current = false; draw(); }
    };

    const local = (e: { clientX: number; clientY: number }) => { const r = canvas.getBoundingClientRect(); const k = r.width / (W || 1) || 1; return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; };
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch: { d: number; z: number } | null = null;
    const gap = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const down = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) { pinch = { d: gap(), z: zoomTarget }; drag = null; vel = { lon: 0, lat: 0 }; return; }
      const p = local(e);
      if (Math.hypot(p.x - cx, p.y - cy) > R + 10) return; // only grab the globe itself
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
      fly = null; vel = { lon: 0, lat: 0 }; target = { lon: lon0, lat: lat0 };
      lastMove = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const move = (e: PointerEvent) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pointers.size === 2) { zoomTarget = Math.max(ZMIN, Math.min(ZMAX, pinch.z * gap() / (pinch.d || 1))); zoom = zoomTarget; R = baseR * zoom; dirty.current = true; idleAt = performance.now(); return; }
      if (!drag) return;
      if (pointers.size > 1) return; // pinching
      const now = performance.now(), k = degPerPx() / scaleNow();
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
      target = { lon: target.lon - dx * k, lat: clampLat(target.lat + dy * k) };
      const dtm = Math.max(1, now - lastMove.t);
      vel = { lon: (-(e.clientX - lastMove.x) * k) / dtm, lat: ((e.clientY - lastMove.y) * k) / dtm };
      lastMove = { x: e.clientX, y: e.clientY, t: now };
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return; }
      if (!drag) return;
      const wasTap = !drag.moved; drag = null; idleAt = performance.now();
      if (performance.now() - lastMove.t > 80 || wasTap) vel = { lon: 0, lat: 0 };
      const cap = 0.5; vel = { lon: Math.max(-cap, Math.min(cap, vel.lon)), lat: Math.max(-cap, Math.min(cap, vel.lat)) };
      if (wasTap) {
        const p = local(e);
        const hitPin = live.current.showPins && pinSpots.find(s => Math.hypot(s.x - p.x, s.y - p.y) < 12);
        if (hitPin) { live.current.onPin(hitPin.id); return; }
        if (Math.hypot(p.x - cx, p.y - cy) > R) return;
        // Paths are built in CSS pixels; test with an identity transform so taps match on every screen density
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        const keys = [...paths.keys()].reverse(); // top-most first (Palestine is drawn last)
        let hit: string | null = null;
        for (const k of keys) { if (ctx.isPointInPath(paths.get(k)!, p.x, p.y)) { hit = k; break; } }
        ctx.restore();
        if (hit) live.current.onPick(hit, countryName(hit));
        dirty.current = true;
      }
    };
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomTarget = Math.max(ZMIN, Math.min(ZMAX, zoomTarget * Math.exp(-e.deltaY * 0.0015))); idleAt = performance.now(); };
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('resize', resize); control.current = null;
      canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
    };
  }, []);

  return (
    <div ref={wrap} style={{ position: 'absolute', inset: 0 }}>
      <canvas ref={cvs} style={{ display: 'block', position: 'absolute', left: 0, top: 0, touchAction: 'none', cursor: 'grab' }} aria-label="3D globe. Drag to spin, tap a country to mark it." role="img" />
    </div>
  );
}
