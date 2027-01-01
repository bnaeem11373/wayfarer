/** The passport on the profile: big, and it tilts and shines with your finger, and with your phone once you allow that. */
import type * as ReactTypes from 'react';
import type { Cover } from './covers';
import type { AppTheme } from './palettes';

interface Props { cover: Cover; name: string; stamps: number; t: AppTheme; onOpen(): void; /** Half the width of the screen, with the words beside the passport. */ small?: boolean }
type Motion = typeof DeviceOrientationEvent & { requestPermission?(): Promise<'granted' | 'denied'> };

const MAX = 16; // degrees
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
const motion = () => (typeof DeviceOrientationEvent === 'undefined' ? null : DeviceOrientationEvent as Motion);
/** iPhones only share how the phone is held after you said yes, once every time the app opens. */
let allowed = false, refused = false;

export function makePassportCard(React: typeof ReactTypes, CoverArt: ReactTypes.ComponentType<{ cover: Cover; name: string; width?: number }>, headingFont: string) {
  const { useEffect, useLayoutEffect, useRef, useState } = React;
  return function PassportCard({ cover, name, stamps, t, onOpen, small }: Props) {
    const room = useRef<HTMLButtonElement>(null), book = useRef<HTMLSpanElement>(null), light = useRef<HTMLSpanElement>(null);
    const [{ width, row }, setSize] = useState({ width: 0, row: false });
    const [ask, setAsk] = useState(false);
    const hand = useRef({ on: false, x: 0, y: 0, startX: 0, startY: 0, moved: false });

    // As big as the card allows, with room for its edges to lean out and for the line below it.
    useLayoutEffect(() => {
      const el = room.current!;
      const fit = () => {
        // On a short phone the line goes beside the passport.
        const w = el.clientWidth, h = el.clientHeight, row = h < 210;
        if (small) { setSize({ row: true, width: Math.max(44, Math.min(w * 0.46, (h - 22) / 1.4, 120)) }); return; }
        setSize({ row, width: Math.max(60, Math.min(w - (row ? 190 : 96), (h - (row ? 26 : 74)) / 1.4, 300)) });
      };
      fit();
      const watch = new ResizeObserver(fit);
      watch.observe(el);
      return () => watch.disconnect();
    }, []);

    useEffect(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      let frame = 0, last = performance.now(), x = 0, y = 0, phone: [number, number] | null = null, rest: [number, number] | null = null;
      const held = (e: DeviceOrientationEvent) => {
        if (e.gamma == null || e.beta == null) return;
        // How you hold the phone is the middle. It follows slowly, so the cover comes back when you settle.
        rest = rest ? [rest[0] + (e.gamma - rest[0]) * 0.01, rest[1] + (e.beta - rest[1]) * 0.01] : [e.gamma, e.beta];
        phone = [clamp((e.gamma - rest[0]) / 22), clamp((e.beta - rest[1]) / 22)];
      };
      addEventListener('deviceorientation', held);
      // Some phones simply tell how they are held. Only one that stays silent and can be asked gets the button.
      const quiet = setTimeout(() => { if (!phone && !allowed && !refused && motion()?.requestPermission && matchMedia('(pointer: coarse)').matches) setAsk(true); }, 700);
      const draw = (now: number) => {
        frame = requestAnimationFrame(draw);
        const h = hand.current, sway: [number, number] = [Math.sin(now / 1500) * 0.5, Math.cos(now / 2100) * 0.28];
        const [toX, toY] = h.on ? [h.x, h.y] : phone ?? sway;
        // The same speed on every screen, whether it draws 30 or 120 pictures a second.
        const k = 1 - Math.exp((last - now) / 130);
        last = now; x += (toX - x) * k; y += (toY - y) * k;
        if (book.current) book.current.style.transform = `rotateX(${(-y * MAX).toFixed(2)}deg) rotateY(${(x * MAX).toFixed(2)}deg)`;
        if (light.current) light.current.style.transform = `translate(${(x * 62).toFixed(1)}%, ${(y * 22).toFixed(1)}%)`;
      };
      frame = requestAnimationFrame(draw);
      return () => { cancelAnimationFrame(frame); clearTimeout(quiet); removeEventListener('deviceorientation', held); };
    }, []);

    const at = (e: ReactTypes.PointerEvent) => {
      const r = room.current!.getBoundingClientRect(), h = hand.current;
      h.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1); h.y = clamp(((e.clientY - r.top) / r.height) * 2 - 1);
      if (Math.hypot(e.clientX - h.startX, e.clientY - h.startY) > 12) h.moved = true;
    };
    const allow = async () => {
      try { allowed = await motion()!.requestPermission!() === 'granted'; } catch { /* the phone did not ask */ }
      refused = !allowed;
      setAsk(false);
    };
    return (
      <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex' }}>
        <button ref={room} type="button" className="wf-glow" aria-label={`Open my passport, ${stamps} ${stamps === 1 ? 'stamp' : 'stamps'}`}
          onPointerDown={(e) => { hand.current = { on: true, x: 0, y: 0, startX: e.clientX, startY: e.clientY, moved: false }; at(e); }}
          onPointerMove={(e) => { if (e.pointerType === 'mouse') hand.current.on = true; if (hand.current.on) at(e); }}
          onPointerUp={(e) => { if (e.pointerType !== 'mouse') hand.current.on = false; }}
          onPointerLeave={() => { hand.current.on = false; }}
          onPointerCancel={() => { hand.current.on = false; }}
          onClick={(e) => { if (e.detail && hand.current.moved) { hand.current.moved = false; return; } onOpen(); }}
          style={{
            flex: 1, minWidth: 0, display: 'flex', flexDirection: row ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: small ? 12 : row ? 22 : 12, padding: 8, borderRadius: small ? 20 : 24, border: `1px solid ${cover.foil}66`,
            background: `radial-gradient(circle at 50% 42%, ${cover.foil}38, transparent 62%), ${t.surface}`, cursor: 'pointer', overflow: 'hidden', perspective: 900, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none',
          }}>
          <span ref={book} style={{ position: 'relative', display: 'block', width, height: width * 1.4, flexShrink: 0, willChange: 'transform' }}>
            <CoverArt cover={cover} name={name} width={width} />
            <span aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: width * 0.045, overflow: 'hidden', pointerEvents: 'none' }}>
              <span ref={light} style={{ position: 'absolute', inset: '-40% -60%', willChange: 'transform', background: `linear-gradient(112deg, transparent 38%, ${t.visited}3d 44%, rgba(255,255,255,.34) 50%, ${t.accent}52 56%, transparent 62%)` }} />
            </span>
          </span>
          {small ? (
            <span style={{ position: 'relative', zIndex: 1, textAlign: 'left', fontFamily: headingFont, fontSize: 16, lineHeight: 1.2, fontWeight: 800, color: t.ink, paddingTop: ask ? 34 : 0 }}>
              {stamps}<br />{stamps === 1 ? 'stamp' : 'stamps'}
              <span style={{ display: 'block', marginTop: 5, fontSize: 12, fontWeight: 700, color: t.visited }}>Open ›</span>
            </span>
          ) : <span style={{ position: 'relative', zIndex: 1, textAlign: row ? 'left' : 'center', fontFamily: headingFont, fontSize: row ? 24 : 20, lineHeight: row ? '28px' : '24px', fontWeight: 800, color: t.ink }}>
            {stamps} {stamps === 1 ? 'stamp' : 'stamps'}<span style={{ display: row ? 'block' : 'inline', fontSize: 13, lineHeight: '18px', fontWeight: 600, color: t.muted }}>{row ? '' : ' · '}Tap to open</span>
          </span>}
        </button>
        {ask && (
          <button type="button" onClick={allow} aria-label="Tilt with phone" style={{ position: 'absolute', zIndex: 2, top: small ? 7 : 10, right: small ? 7 : 10, width: small ? 36 : 48, height: small ? 36 : 52, padding: 0, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="8" y="4" width="8" height="16" rx="2" transform="rotate(14 12 12)" /><path d="M3.5 9v6M20.5 9v6" /></svg>
            {!small && 'Tilt'}
          </button>
        )}
      </div>
    );
  };
}
