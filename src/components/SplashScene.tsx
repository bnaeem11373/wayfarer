import { useEffect, useRef } from 'react';
import { ICON_BG, installAppIcon } from '../lib/appIcon';
import { SERIF } from '../lib/store';

const DURATION = 2800;

/** Opening: a globe spins up, a route draws across it, then the wordmark. Tap to skip. */
export function Splash({ onDone }: { onDone: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    installAppIcon();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const id = setTimeout(onDone, reduce ? 700 : DURATION);
    return () => clearTimeout(id);
  }, [onDone]);

  useEffect(() => {
    const canvas = cv.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const parent = canvas.parentElement!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stars = Array.from({ length: 72 }, (_, i) => {
      const n = (k: number) => { const x = Math.sin(i * k) * 43758.5453; return x - Math.floor(x); };
      return { u: n(12.9898), v: n(78.233), a: 0.28 + (i % 5) * 0.12, big: i % 9 === 0, p: i * 0.7 };
    });
    let raf = 0;
    const start = performance.now();
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = parent.clientWidth, h = parent.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(parent);
    const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - t, 3); };
    const frame = (now: number) => {
      const w = parent.clientWidth, h = parent.clientHeight;
      const t = reduce ? 1 : (now - start) / DURATION;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = ICON_BG; ctx.fillRect(0, 0, w, h);
      const starA = ease(t / 0.22);
      ctx.fillStyle = '#F2F5FF';
      for (const s of stars) {
        const tw = 0.62 + 0.38 * Math.sin(now / 320 + s.p);
        ctx.globalAlpha = starA * s.a * tw;
        ctx.beginPath(); ctx.arc(s.u * w, s.v * h * 0.78, s.big ? 1.5 : 0.75, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const cx = w / 2, cy = h * 0.4;
      const R = Math.min(w * 0.34, h * 0.2);
      const pop = ease(t / 0.26);
      const scale = 0.55 + 0.45 * pop;
      const spin = reduce ? 0.4 : t * Math.PI * 1.6;
      ctx.save();
      ctx.translate(cx, cy); ctx.scale(scale, scale); ctx.globalAlpha = pop;
      ctx.shadowColor = '#7C5CFF99'; ctx.shadowBlur = 32;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fillStyle = '#14183A'; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = '#F2F5FF'; ctx.globalAlpha = pop * 0.4; ctx.lineWidth = 1.15;
      for (let i = 0; i < 6; i++) {
        const rx = Math.abs(Math.cos(spin + i * 0.55)) * R;
        if (rx < 1.5) continue;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, R, 0, 0, Math.PI * 2); ctx.stroke();
      }
      for (const yy of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(-R, yy * R); ctx.lineTo(R, yy * R); ctx.stroke(); }
      // One continuous stroke that grows. A dash pattern was breaking the line into pieces.
      const grow = ease((t - 0.3) / 0.4);
      const P0 = { x: -R * 0.46, y: R * 0.22 };
      const P1 = { x: -R * 0.08, y: -R * 0.28 };
      const P2 = { x: R * 0.16, y: R * 0.08 };
      const P3 = { x: R * 0.4, y: -R * 0.2 };
      const bez = (u: number) => {
        const m = 1 - u;
        return {
          x: m * m * m * P0.x + 3 * m * m * u * P1.x + 3 * m * u * u * P2.x + u * u * u * P3.x,
          y: m * m * m * P0.y + 3 * m * m * u * P1.y + 3 * m * u * u * P2.y + u * u * u * P3.y,
        };
      };
      if (grow > 0) {
        ctx.globalAlpha = pop; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#22E3B5';
        ctx.setLineDash([]);
        ctx.beginPath();
        const steps = 48;
        const n = Math.max(1, Math.ceil(steps * grow));
        const a0 = bez(0);
        ctx.moveTo(a0.x, a0.y);
        for (let i = 1; i < n; i++) { const p = bez(i / steps); ctx.lineTo(p.x, p.y); }
        const tip = bez(grow);
        ctx.lineTo(tip.x, tip.y);
        ctx.stroke();
      }
      const pin = ease((t - 0.7) / 0.14);
      if (pin > 0) {
        const tip = bez(1);
        ctx.save(); ctx.globalAlpha = pin; ctx.translate(tip.x, tip.y); ctx.scale(pin, pin);
        ctx.fillStyle = '#FF5FA2';
        ctx.beginPath(); ctx.moveTo(0, 11); ctx.bezierCurveTo(-15, -2, -9, -20, 0, -20); ctx.bezierCurveTo(9, -20, 15, -2, 0, 11); ctx.fill();
        ctx.fillStyle = ICON_BG; ctx.beginPath(); ctx.arc(0, -9, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      ctx.globalAlpha = pop; ctx.strokeStyle = '#F2F5FF'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return (
    <div onClick={onDone} style={{ height: '100%', position: 'relative', background: ICON_BG, cursor: 'pointer', overflow: 'hidden' }}>
      <canvas ref={cv} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <style>{`
        .wf-splash-word{animation:wfSplashUp .65s .85s ease-out both}
        .wf-splash-bar{transform-origin:left;animation:wfSplashLoad 2.6s ease-out forwards}
        @keyframes wfSplashUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
        @keyframes wfSplashLoad{from{transform:scaleX(0)}to{transform:scaleX(1)}}
        @media (prefers-reduced-motion: reduce){
          .wf-splash-word,.wf-splash-bar{animation:none;opacity:1;transform:none}
        }
      `}</style>
      <div className="wf-splash-word" style={{ position: 'absolute', left: 24, right: 24, top: '66%', textAlign: 'center' }}>
        <div style={{ fontFamily: SERIF, fontSize: 36, color: '#F2F5FF', fontWeight: 800, letterSpacing: '-0.02em' }}>Wayfarer</div>
        <div style={{ fontSize: 14, color: '#A9B3D6', marginTop: 4 }}>Every place you've been. Every place you'll go.</div>
      </div>
      <div style={{ position: 'absolute', bottom: 36, left: '50%', width: 120, height: 4, marginLeft: -60, borderRadius: 2, background: '#26305A', overflow: 'hidden' }}>
        <div className="wf-splash-bar" style={{ height: '100%', width: '100%', background: 'linear-gradient(90deg,#22E3B5,#7C5CFF)' }} />
      </div>
    </div>
  );
}
