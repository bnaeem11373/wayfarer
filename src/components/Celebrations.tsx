import { useEffect, useRef, useState } from 'react';
import { useStore, setState, themeOf, SERIF, type Theme } from '../lib/store';
import { badges, unlocked } from '../lib/badges';
import { Medal } from './AchievementsView';
import { feedback } from '../lib/feedback';

/** Confetti burst drawn on a canvas; removes itself when done. */
export function Confetti({ colors, onDone }: { colors: string[]; onDone?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const W = (cv.width = cv.offsetWidth * 2), H = (cv.height = cv.offsetHeight * 2);
    const parts = Array.from({ length: 140 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.2, y: H * 0.38,
      vx: (Math.random() - 0.5) * 26, vy: -Math.random() * 30 - 10,
      s: 6 + Math.random() * 10, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: colors[Math.floor(Math.random() * colors.length)],
    }));
    let raf = 0; const start = performance.now();
    const tick = (now: number) => {
      const el = now - start;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = el > 1900 ? Math.max(0, 1 - (el - 1900) / 700) : 1;
      for (const p of parts) {
        p.vy += 0.9; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore();
      }
      if (el < 2600) raf = requestAnimationFrame(tick); else done.current?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 60 }} />;
}

/** Watches the badge list; when a new one unlocks, shows confetti and a card. */
export function Celebrations() {
  const s = useStore(); const t = themeOf(s.theme);
  const [queue, setQueue] = useState<{ id: string; name: string; desc: string }[]>([]);
  const list = badges(s);
  const ids = list.filter(unlocked).map(b => b.id);
  const key = ids.join(',');

  useEffect(() => {
    if (!s.user) return;
    // First run: everything already earned counts as seen (no flood of pop-ups)
    if (s.seenBadges == null) { setState(st => ({ ...st, seenBadges: ids })); return; }
    const fresh = list.filter(b => unlocked(b) && !s.seenBadges!.includes(b.id));
    if (fresh.length) {
      setQueue(q => [...q, ...fresh.filter(f => !q.some(x => x.id === f.id)).map(b => ({ id: b.id, name: b.name, desc: b.desc }))]);
      setState(st => ({ ...st, seenBadges: Array.from(new Set([...(st.seenBadges ?? []), ...fresh.map(f => f.id)])) }));
    }
  }, [key, !!s.user]);

  const cur = queue[0];
  if (!cur) return null;
  return <CelebrationCard key={cur.id} t={t} title="Achievement unlocked" name={cur.name} desc={cur.desc} onClose={() => setQueue(q => q.slice(1))} />;
}

export function CelebrationCard({ t, title, name, desc, onClose, sound = 'badge' }: { t: Theme; title: string; name: string; desc: string; onClose: () => void; sound?: 'badge' | 'win' }) {
  useEffect(() => { feedback(sound); const id = setTimeout(onClose, 4500); return () => clearTimeout(id); }, []);
  return (
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 55, display: 'grid', placeItems: 'center', background: 'rgba(0,0,0,.45)', cursor: 'pointer' }}>
      <style>{`@keyframes wfCeleb{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.06);opacity:1}100%{transform:scale(1)}}`}</style>
      <Confetti colors={[t.visited, t.wish, t.accent, '#FFD54A', '#FFFFFF']} />
      <div style={{ animation: 'wfCeleb .5s ease-out both', width: 280, padding: 22, borderRadius: 24, background: t.surface, border: `1.5px solid ${t.visited}`, boxShadow: `0 0 40px ${t.visited}88`, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <Medal ok c={t.visited} line={t.line} size={64} />
        <div style={{ fontSize: 12, color: t.muted }}>{title}</div>
        <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 700 }}>{name}</div>
        <div style={{ fontSize: 13, color: t.ink }}>{desc}</div>
        <div style={{ fontSize: 12, color: t.muted, marginTop: 6 }}>Tap to continue</div>
      </div>
    </div>
  );
}
