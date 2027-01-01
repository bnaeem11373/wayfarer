/**
 * The opening screen: a holographic globe with planes and their trails, in the colors of your theme.
 * One more plane flies past and leaves the name glowing behind it, under a drifting sky with shooting stars.
 */
import type * as ReactTypes from 'react';
import { mix, type AppTheme } from './palettes';

export interface SplashDeps {
  React: typeof ReactTypes;
  useStore(): { theme: string };
  themeOf(id: string): AppTheme;
  headingFont: string;
  /** Sets the page title, icon and status bar color. */
  prepare(): void;
}

const LENGTH = 3200, CALM_LENGTH = 700;
/** When the plane leaves, passes the first and last letter, and is gone. In milliseconds. */
const LEAVES = 450, FIRST = 1050, LAST = 1750, GONE = 2200;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const out = (v: number) => 1 - (1 - clamp(v)) ** 3;

/** The same hue, as bright as light on a night sky. Light themes have deep colors that would vanish there. */
function neon(hex: string, turn = 0, light = 0.64): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const top = Math.max(r, g, b), low = Math.min(r, g, b), d = top - low || 1, l = (top + low) / 2;
  const hue = 60 * (top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4) + turn;
  const full = Math.max(0.78, d / (1 - Math.abs(2 * l - 1) || 1)), a = Math.min(1, full) * Math.min(light, 1 - light);
  return '#' + [0, 8, 4].map((n) => { const k = (n + hue / 30 + 12) % 12; return Math.round(255 * (light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
}
function colorsOf(t: AppTheme) {
  const main = neon(t.visited), other = neon(t.wish), glow = t.accent === t.visited ? neon(t.accent, 38) : neon(t.accent, 0, 0.7);
  const soft = (c: string) => mix(c, '#FFFFFF', 0.55);
  return {
    main, glow, halo: neon(t.accent),
    sky: [mix(t.accent, '#0B101C', 0.11), mix(t.accent, '#060910', 0.03), '#020308'],
    globe: mix(t.dark ? t.accent : neon(t.accent), '#060A18', 0.16),
    tracks: [main, soft(other), glow, other, soft(main), soft(glow)],
  };
}

const noise = (i: number, k: number) => { const v = Math.sin(i * k) * 43758.5453; return v - Math.floor(v); };
const STARS = Array.from({ length: 180 }, (_, i) => {
  const kind = i % 17;
  // Bigger stars are nearer, so they drift faster.
  return { u: noise(i, 12.9898), v: noise(i, 78.233), a: 0.2 + (i % 7) * 0.1, r: kind === 0 ? 1.7 : kind % 5 === 0 ? 1.15 : 0.55, spark: kind === 0, p: i * 0.7, drift: kind === 0 ? 15 : kind % 5 === 0 ? 9 : 4.5 };
});
/** side and climb tilt the circle a group of planes flies. */
const TRACKS = [
  { side: -1.15, climb: -0.5, n: 3 }, { side: -0.72, climb: -0.36, n: 2 }, { side: -0.38, climb: -0.18, n: 3 },
  { side: 0.38, climb: 0.18, n: 3 }, { side: 0.72, climb: 0.36, n: 2 }, { side: 1.15, climb: 0.5, n: 3 },
].flatMap((e, color) => Array.from({ length: e.n }, (_, i) => ({ side: e.side, climb: e.climb, phase: (i * 2 * Math.PI) / e.n + (Math.PI / 7) * color, color })));
const SPEED = 2.6, TRAIL = 0.55;
const PLANE: [number, number][] = [[12, 0], [2.2, 1.5], [-1.6, 7.2], [-3.8, 7.2], [-0.6, 1.7], [-7.4, 2.6], [-8.6, 1.2], [-3.2, 0], [-8.6, -1.2], [-7.4, -2.6], [-0.6, -1.7], [-3.8, -7.2], [-1.6, -7.2], [2.2, -1.5]];
type Pen = CanvasRenderingContext2D;
const planePath = (g: Pen) => { g.beginPath(); PLANE.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

export function makeSplash({ React, useStore, themeOf, headingFont, prepare }: SplashDeps) {
  const { useEffect, useMemo, useRef } = React;
  return function Splash({ onDone }: { onDone(): void }) {
    const theme = themeOf(useStore().theme), colors = useMemo(() => colorsOf(theme), [theme]);
    const paint = useRef(colors);
    paint.current = colors;
    const sky = useRef<HTMLCanvasElement>(null), front = useRef<HTMLCanvasElement>(null);
    const word = useRef<HTMLDivElement>(null), letters = useRef<HTMLSpanElement>(null), rule = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null);
    const calm = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);

    useEffect(() => {
      prepare();
      const timer = setTimeout(onDone, calm ? CALM_LENGTH : LENGTH);
      return () => clearTimeout(timer);
    }, [onDone]);

    useEffect(() => {
      const box = sky.current!.parentElement!, g = sky.current?.getContext('2d'), f = front.current?.getContext('2d');
      if (!g || !f) return;
      // Kept here, because one last frame can come after the screen has closed.
      const nameEl = word.current!, lettersEl = letters.current!, ruleEl = rule.current!, tagEl = tag.current!;
      let w = 0, h = 0, name = { left: 0, right: 0, mid: 0 };
      const measure = () => {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        w = box.clientWidth; h = box.clientHeight;
        for (const pen of [g, f]) {
          pen.canvas.width = Math.max(1, Math.round(w * ratio)); pen.canvas.height = Math.max(1, Math.round(h * ratio));
          pen.setTransform(ratio, 0, 0, ratio, 0, 0);
        }
        name = { left: nameEl.offsetLeft, right: nameEl.offsetLeft + nameEl.offsetWidth, mid: nameEl.offsetTop + nameEl.offsetHeight / 2 };
      };
      measure();
      const watch = new ResizeObserver(measure);
      watch.observe(box);
      watch.observe(nameEl); // the font can arrive later
      // A little different every time you open the app.
      const falling = [300, 1250, 2050, 2600].map((at, i) => ({ at: at + Math.random() * 250, x: [0.5, 0.95, 0.35, 0.8][i] + Math.random() * 0.15, y: [0.04, 0.1, 0.03, 0.78][i] + Math.random() * 0.06, long: 90 + Math.random() * 60 }));

      const drawSky = (ms: number, k: number, now: number) => {
        const c = paint.current, back = g.createRadialGradient(w * 0.5, h * 0.36, Math.min(w, h) * 0.05, w * 0.5, h * 0.42, Math.max(w, h) * 0.78);
        back.addColorStop(0, c.sky[0]); back.addColorStop(0.42, c.sky[1]); back.addColorStop(1, c.sky[2]);
        g.globalAlpha = 1; g.fillStyle = back; g.fillRect(0, 0, w, h);
        const show = out(k / 0.22), gone = calm ? 0 : ms / 1000;
        for (const s of STARS) {
          const x = (((s.u * w - gone * s.drift) % w) + w) % w, y = (s.v * h + gone * s.drift * 0.35) % h;
          const quiet = y > h * 0.6 && y < h * 0.84 ? 0.32 : 1; // behind the name
          g.globalAlpha = show * s.a * (0.55 + 0.45 * Math.sin(now / 320 + s.p)) * quiet;
          g.fillStyle = s.spark ? '#E7F4FF' : '#F2F5FF';
          g.beginPath(); g.arc(x, y, s.r, 0, Math.PI * 2); g.fill();
          if (s.spark) { g.strokeStyle = '#F7FBFF'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x - 3.2, y); g.lineTo(x + 3.2, y); g.moveTo(x, y - 3.2); g.lineTo(x, y + 3.2); g.stroke(); }
        }
        if (calm) return;
        for (const s of falling) {
          const q = (ms - s.at) / 620;
          if (q <= 0 || q >= 1) continue;
          const way = out(q) * w * 0.62, x = s.x * w - way, y = s.y * h + way * 0.5, tail = s.long * Math.sin(q * Math.PI);
          const light = g.createLinearGradient(x, y, x + tail * 0.894, y - tail * 0.447);
          light.addColorStop(0, '#FFFFFF'); light.addColorStop(0.3, `${c.main}B0`); light.addColorStop(1, `${c.main}00`);
          g.globalAlpha = Math.min(1, (1 - q) * 2.2); g.strokeStyle = light; g.lineWidth = 1.8; g.lineCap = 'round';
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + tail * 0.894, y - tail * 0.447); g.stroke();
          g.fillStyle = '#FFFFFF'; g.shadowColor = c.main; g.shadowBlur = 10; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); g.shadowBlur = 0;
        }
        g.globalAlpha = 1;
      };

      const drawGlobe = (ms: number, k: number) => {
        const c = paint.current, r = Math.min(w * 0.34, h * 0.2), show = out(k / 0.26), turn = calm ? 0.4 : k * Math.PI * 1.6, time = calm ? 1.6 : ms / 1000;
        const on = (e: (typeof TRACKS)[number], a: number) => {
          const s = Math.sin(a), q = Math.cos(a), x = Math.sin(e.side) * q, o = Math.cos(e.climb), u = Math.sin(e.climb);
          return { x: (x * o - s * u) * r, y: -(x * u + s * o) * r, z: Math.cos(e.side) * q };
        };
        const planes = (near: boolean) => {
          for (const e of TRACKS) {
            const a = e.phase + time * SPEED, color = c.tracks[e.color];
            g.lineCap = 'round'; g.strokeStyle = color; g.shadowBlur = 0;
            let from = on(e, a - TRAIL);
            for (let i = 1; i <= 28; i++) {
              const u = i / 28, to = on(e, a - (1 - u) * TRAIL);
              if (from.z >= 0 === near && to.z >= 0 === near) {
                g.globalAlpha = show * (0.08 + 0.9 * u * u) * (near ? 1 : 0.45); g.lineWidth = 0.7 + u * 2;
                g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(to.x, to.y); g.stroke();
              }
              from = to;
            }
            const p = on(e, a), ahead = on(e, a + 0.07);
            if (p.z >= 0 !== near) continue;
            const size = (0.78 + 0.22 * clamp((p.z + 1) / 2)) * 1.05;
            g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(ahead.y - p.y, ahead.x - p.x)); g.scale(size, size);
            g.globalAlpha = show * (near ? 1 : 0.55); g.fillStyle = color; g.shadowColor = color; g.shadowBlur = near ? 8 : 0;
            planePath(g); g.fill(); g.restore();
          }
        };
        const ball = () => { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); };
        g.save(); g.translate(w / 2, h * 0.4); g.scale(0.55 + 0.45 * show, 0.55 + 0.45 * show);
        planes(false);
        g.globalAlpha = show; g.shadowColor = `${c.halo}99`; g.shadowBlur = 32; g.fillStyle = c.globe; ball(); g.fill(); g.shadowBlur = 0;
        g.save(); ball(); g.clip();
        g.strokeStyle = '#F2F5FF'; g.globalAlpha = show * 0.4; g.lineWidth = 1.15;
        for (let i = 0; i < 6; i++) { const x = Math.abs(Math.cos(turn + i * 0.55)) * r; if (x >= 1.5) { g.beginPath(); g.ellipse(0, 0, x, r, 0, 0, Math.PI * 2); g.stroke(); } }
        for (const y of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(-r, y * r); g.lineTo(r, y * r); g.stroke(); }
        g.restore();
        g.globalAlpha = show; g.strokeStyle = '#F2F5FF'; g.lineWidth = 2.6; ball(); g.stroke();
        planes(true);
        g.restore();
      };

      /** From the left edge down to the name, straight through it, and up and away to the right. */
      const route = (ms: number) => {
        const { left, right, mid } = name, speed = (right - left) / (LAST - FIRST);
        if (ms < FIRST) { const q = (FIRST - ms) / (FIRST - LEAVES); return { x: left - q * (left + 60), y: mid - h * 0.2 * q * q }; }
        if (ms <= LAST) return { x: left + (ms - FIRST) * speed, y: mid };
        const q = (ms - LAST) / (GONE - LAST);
        return { x: right + q * (w - right + 60), y: mid - h * 0.16 * q * q };
      };
      const drawName = (ms: number) => {
        const c = paint.current, { left, right } = name;
        f.clearRect(0, 0, w, h);
        const reach = calm ? 1 : clamp((route(ms).x - left) / (right - left || 1)), cool = calm ? 1 : out((ms - LAST) / 700);
        const glow = (1 - cool) * 0.9;
        lettersEl.style.clipPath = reach < 1 ? `inset(-10px ${(1 - reach) * 100}% -10px -10px)` : 'none';
        // It comes out white hot, then settles into its normal glow.
        nameEl.style.filter = `brightness(${1 + glow * 0.5}) drop-shadow(0 0 ${4 + glow * 18}px ${c.main}${glow > 0.02 ? 'CC' : '00'}) drop-shadow(0 10px 18px ${c.halo}59)`;
        ruleEl.style.transform = `scaleX(${calm ? 1 : out((ms - LAST + 250) / 500)})`;
        tagEl.style.opacity = String(calm ? 1 : out((ms - LAST + 50) / 500));
        if (calm || ms < LEAVES || ms > GONE + 500) return;
        // The trail lies behind the letters. Short pieces without overlap, so it stays one smooth line.
        const n = 60, long = 560;
        g.lineCap = 'butt';
        for (const [wide, strong] of [[4, 0.22], [1, 1]]) for (let i = 0; i < n; i++) {
          const u = (i + 1) / n, from = ms - long * (1 - i / n), to = ms - long * (1 - u);
          if (from < LEAVES || from > GONE) continue;
          const a = route(from), b = route(Math.min(to, GONE));
          g.globalAlpha = u * u * strong; g.strokeStyle = wide > 1 || u < 0.7 ? c.main : '#FFFFFF'; g.lineWidth = (0.8 + u * 2.6) * wide;
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
        // Sparks that fall out of the trail.
        for (let i = 0; i < 34; i++) {
          const born = LEAVES + 150 + (i / 34) * (GONE - LEAVES - 150), age = (ms - born) / 650;
          if (age <= 0 || age >= 1) continue;
          const at = route(born), side = noise(i + 1, 12.9898) - 0.5;
          g.globalAlpha = (1 - age) * 0.9; g.fillStyle = c.tracks[i % 6];
          g.beginPath(); g.arc(at.x - age * 14, at.y + side * 34 * out(age) + age * age * 16, 1.9 * (1 - age * 0.6), 0, 7); g.fill();
        }
        if (ms < GONE) {
          const p = route(ms), ahead = route(ms + 12);
          f.save(); f.translate(p.x, p.y); f.rotate(Math.atan2(ahead.y - p.y, ahead.x - p.x)); f.scale(2.5, 2.5);
          f.globalAlpha = 1; f.fillStyle = '#FFFFFF'; f.shadowColor = c.main; f.shadowBlur = 22; planePath(f); f.fill(); f.restore();
        }
        f.globalAlpha = g.globalAlpha = 1;
      };

      const start = performance.now();
      let frame = 0;
      const draw = (now: number) => {
        const ms = Math.max(0, now - start), k = calm ? 1 : ms / LENGTH;
        drawSky(ms, k, now); drawGlobe(ms, k); drawName(ms);
        frame = requestAnimationFrame(draw);
      };
      draw(start);
      return () => { cancelAnimationFrame(frame); watch.disconnect(); };
    }, []);

    const layer: ReactTypes.CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
    return (
      <div onClick={onDone} style={{ height: '100%', position: 'relative', background: '#020308', cursor: 'pointer', overflow: 'hidden' }}>
        <canvas ref={sky} aria-hidden="true" style={layer} />
        <style>{`
          .wf-splash-bar{transform-origin:left;animation:wfSplashLoad 3s ease-out forwards}
          @keyframes wfSplashLoad{from{transform:scaleX(0)}to{transform:scaleX(1)}}
          @media (prefers-reduced-motion: reduce){.wf-splash-bar{animation:none}}
        `}</style>
        <div ref={word} className="wf-splash-word" style={{ position: 'absolute', left: 0, right: 0, top: '66%', width: 'max-content', margin: '0 auto', fontFamily: headingFont, fontSize: 40, fontWeight: 800, letterSpacing: '0.08em', lineHeight: 1 }}>
          <span ref={letters} style={{ display: 'block', clipPath: calm ? 'none' : 'inset(0 100% 0 0)', background: `linear-gradient(185deg, #FFFFFF 0%, ${mix(colors.main, '#FFFFFF', 0.2)} 46%, ${mix(colors.halo, '#FFFFFF', 0.62)} 100%)`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Safarpolis</span>
        </div>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 'calc(66% + 52px)', textAlign: 'center' }}>
          <div ref={rule} style={{ width: 88, height: 1, margin: '0 auto', transform: calm ? 'none' : 'scaleX(0)', background: `linear-gradient(90deg, transparent, ${colors.main}, ${colors.glow}, transparent)` }} />
          <div ref={tag} style={{ fontSize: 13, letterSpacing: '0.08em', color: mix(colors.halo, '#A9B4CC', 0.25), marginTop: 10, opacity: calm ? 1 : 0 }}>Every place you've been. Every place you'll go.</div>
        </div>
        <canvas ref={front} aria-hidden="true" style={{ ...layer, pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: 36, left: '50%', width: 120, height: 4, marginLeft: -60, borderRadius: 2, background: mix(colors.halo, '#10141F', 0.08), overflow: 'hidden' }}>
          <div className="wf-splash-bar" style={{ height: '100%', width: '100%', background: `linear-gradient(90deg, ${colors.main}, ${colors.halo})` }} />
        </div>
      </div>
    );
  };
}
