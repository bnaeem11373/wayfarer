import { useEffect, useRef, useState, type ReactNode } from 'react';
import type React from 'react';
import { feedback } from '../../lib/feedback';

/**
 * Page-turn book. Pages turn on a hinge along the left edge (like a passport):
 *  - next: the current page lifts and swings left, revealing the next page underneath
 *  - previous: the previous page swings back in from the left
 * Swipe left/right or use the buttons. Respects "reduce motion" (falls back to a fade).
 */
export interface FlipControl { go: (dir: 1 | -1) => void; busy: () => boolean }
export function FlipBook({ page, pages, onPage, render, height, control }: {
  page: number; pages: number; onPage: (p: number) => void;
  render: (p: number) => ReactNode; height?: number | string;
  control?: React.MutableRefObject<FlipControl | null>;
}) {
  const [flip, setFlip] = useState<{ from: number; to: number; dir: 1 | -1 } | null>(null);
  const [drag, setDrag] = useState<number | null>(null); // 0..1 progress while swiping
  const start = useRef<{ x: number; w: number } | null>(null);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const DUR = reduce ? 160 : 620;

  // Finish a turn after the animation, then hand the new page to the parent
  useEffect(() => {
    if (!flip) return;
    const id = setTimeout(() => { onPage(flip.to); setFlip(null); }, DUR);
    return () => clearTimeout(id);
  }, [flip]);

  const go = (dir: 1 | -1) => {
    const to = page + dir;
    if (flip || to < 0 || to >= pages) return;
    setFlip({ from: page, to, dir });
    feedback('page');
  };
  if (control) control.current = { go, busy: () => !!flip };

  // Swipe: drag left for next, right for previous; release past 30% to turn
  const down = (e: React.PointerEvent) => {
    if (flip) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    start.current = { x: e.clientX, w: r.width }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    const pr = Math.max(-1, Math.min(1, dx / start.current.w));
    if ((pr < 0 && page < pages - 1) || (pr > 0 && page > 0)) setDrag(pr); else setDrag(0);
  };
  const up = () => {
    const d = drag ?? 0; start.current = null; setDrag(null);
    if (d < -0.3) go(1); else if (d > 0.3) go(-1);
  };

  // What's on screen: base page underneath + the turning leaf on top
  const turning = flip ?? (drag && drag !== 0 ? { from: page, to: page + (drag < 0 ? 1 : -1), dir: (drag < 0 ? 1 : -1) as 1 | -1 } : null);
  const under = turning ? (turning.dir === 1 ? turning.to : turning.from) : page;
  const leaf = turning ? (turning.dir === 1 ? turning.from : turning.to) : null;
  // Leaf angle: 0 = flat on the book, -180 = fully turned to the left
  const dragAngle = drag == null ? null : drag < 0 ? drag * 180 : -180 + drag * 180;
  const anim = flip && !reduce ? (flip.dir === 1 ? 'wfTurnNext' : 'wfTurnPrev') : null;

  return (
    <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      style={{ position: 'relative', flex: 1, minHeight: 0, height, perspective: 1600, touchAction: 'pan-y', userSelect: 'none' }}>
      <style>{`
        @keyframes wfTurnNext{0%{transform:rotateY(0)}100%{transform:rotateY(-180deg)}}
        @keyframes wfTurnPrev{0%{transform:rotateY(-180deg)}100%{transform:rotateY(0)}}
        @keyframes wfShadeNext{0%{opacity:0}50%{opacity:.35}100%{opacity:0}}
        @keyframes wfFade{from{opacity:.2}to{opacity:1}}
      `}</style>
      {/* Page underneath */}
      <div key={`u${under}`} style={{ position: 'absolute', inset: 0, animation: flip && reduce ? 'wfFade .16s ease-out' : undefined }}>
        {render(under)}
        {/* Shadow cast by the turning page */}
        {turning && !reduce && <div style={{ position: 'absolute', inset: 0, borderRadius: 14, pointerEvents: 'none', background: 'linear-gradient(90deg, rgba(0,0,0,.28), rgba(0,0,0,0) 55%)', opacity: dragAngle != null ? Math.sin(Math.abs(dragAngle) * Math.PI / 180) * 0.5 : undefined, animation: anim ? `wfShadeNext ${DUR}ms ease-in-out` : undefined }} />}
      </div>
      {/* The turning leaf: front = page, back = blank page reverse */}
      {leaf != null && !reduce && (
        <div style={{
          position: 'absolute', inset: 0, transformOrigin: 'left center', transformStyle: 'preserve-3d',
          transform: dragAngle != null ? `rotateY(${dragAngle}deg)` : undefined,
          animation: anim ? `${anim} ${DUR}ms cubic-bezier(.45,.05,.25,1) forwards` : undefined,
          zIndex: 2, pointerEvents: 'none',
        }}>
          <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden' }}>
            {render(leaf)}
            {/* Light sheen as the page lifts */}
            <div style={{ position: 'absolute', inset: 0, borderRadius: 14, background: 'linear-gradient(270deg, rgba(0,0,0,.18), rgba(255,255,255,0) 40%)' }} />
          </div>
          <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: 14, background: '#EDE5CC', boxShadow: 'inset 0 0 0 1px #D9CFB2' }}>
            <PageArt faint />
          </div>
        </div>
      )}
    </div>
  );
}

/** Light guilloche-style background like a real passport page. */
export const PageArt = ({ faint = false }: { faint?: boolean }) => (
  <svg width="100%" height="100%" viewBox="0 0 200 280" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, opacity: faint ? 0.6 : 1 }} aria-hidden>
    {Array.from({ length: 18 }, (_, i) => (
      <path key={i} d={`M0 ${20 + i * 15} C 50 ${10 + i * 15}, 150 ${30 + i * 15}, 200 ${20 + i * 15}`} fill="none" stroke="#E3D9BD" strokeWidth=".6" />
    ))}
    <circle cx="100" cy="140" r="60" fill="none" stroke="#E6DCC1" strokeWidth="1" />
    <circle cx="100" cy="140" r="44" fill="none" stroke="#E6DCC1" strokeWidth=".7" />
  </svg>
);

/** The cover swinging open on its hinge, then calling onOpened. */
export function CoverOpen({ children, opening, onOpened }: { children: ReactNode; opening: boolean; onOpened: () => void }) {
  useEffect(() => { if (!opening) return; feedback('cover'); const id = setTimeout(onOpened, 700); return () => clearTimeout(id); }, [opening]);
  return (
    <div style={{ perspective: 1400, position: 'relative' }}>
      <style>{`@keyframes wfCoverOpen{0%{transform:rotateY(0)}100%{transform:rotateY(-165deg)}}
        @keyframes wfPeek{0%{opacity:0}40%{opacity:1}100%{opacity:1}}`}</style>
      {/* First page peeking out behind the cover */}
      {opening && <div style={{ position: 'absolute', inset: 0, borderRadius: 12, background: '#F4EEDC', boxShadow: 'inset 0 0 0 1px #D9CFB2', animation: 'wfPeek .7s ease-out both' }}><PageArt /></div>}
      <div style={{ transformOrigin: 'left center', transformStyle: 'preserve-3d', animation: opening ? 'wfCoverOpen .7s cubic-bezier(.5,.05,.3,1) forwards' : undefined, position: 'relative', zIndex: 1 }}>
        <div style={{ backfaceVisibility: 'hidden' }}>{children}</div>
      </div>
    </div>
  );
}
