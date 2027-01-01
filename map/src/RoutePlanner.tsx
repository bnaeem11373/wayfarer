/** Before the replay: every trip in a list you can sort, drag into any order, or leave out. */
import type * as ReactTypes from 'react';
import type { AppTheme } from './palettes';
import { inOrder, monthName, type Visit } from './trips';

/** Ids in the chosen order, those left out, and whether the plane starts at home. */
export interface Plan { order: string[]; off: string[]; home: boolean }
interface Props {
  t: AppTheme;
  visits: Visit[];
  plan: Plan;
  home: string;
  nameOf(key: string): string;
  sound(name: string): void;
  headingFont: string;
  onChange(plan: Plan): void;
  onStart(): void;
  onClose(): void;
}
const ROW = 58;

export function makeRoutePlanner(React: typeof ReactTypes) {
  const { useEffect, useRef, useState } = React;
  return function RoutePlanner({ t, visits, plan, home, nameOf, sound, headingFont, onChange, onStart, onClose }: Props) {
    const list = useRef<HTMLDivElement>(null);
    const rows = inOrder(visits, plan.order), ids = rows.map((v) => v.id);
    const [drag, setDrag] = useState<{ id: string; grab: number; top: number } | null>(null);
    const hand = useRef({ y: 0, ids, drag });
    hand.current.ids = ids; hand.current.drag = drag;
    const off = new Set(plan.off), flying = rows.filter((v) => !off.has(v.id)).length;
    const setOrder = (order: string[]) => onChange({ ...plan, order });
    const move = (id: string, to: number) => {
      const now = hand.current.ids, at = now.indexOf(id), next = Math.max(0, Math.min(now.length - 1, to));
      if (at === next) return;
      const order = now.filter((x) => x !== id);
      order.splice(next, 0, id);
      hand.current.ids = order;
      setOrder(order);
    };
    const follow = () => {
      const { drag: d, y } = hand.current, box = list.current;
      if (!d || !box) return;
      const top = Math.max(0, Math.min((ids.length - 1) * ROW, y - box.getBoundingClientRect().top + box.scrollTop - d.grab));
      setDrag((was) => (was && was.top !== top ? { ...was, top } : was));
      move(d.id, Math.round(top / ROW));
    };
    // Near the top or bottom the list scrolls along with your finger.
    useEffect(() => {
      if (!drag) return;
      const timer = setInterval(() => {
        const box = list.current!, r = box.getBoundingClientRect(), y = hand.current.y;
        const by = y < r.top + 44 ? -9 : y > r.bottom - 44 ? 9 : 0, before = box.scrollTop;
        if (by) { box.scrollTop += by; if (box.scrollTop !== before) follow(); }
      }, 16);
      return () => clearInterval(timer);
    }, [drag?.id]);

    const dated = visits.map((v) => v.id);
    const sorts: [string, string[]][] = [
      ['Oldest first', dated],
      ['Newest first', [...visits].reverse().map((v) => v.id)],
      ['A to Z', [...visits].sort((a, b) => nameOf(a.key).localeCompare(nameOf(b.key)) || a.month.localeCompare(b.month)).map((v) => v.id)],
    ];
    const chip = (on: boolean): ReactTypes.CSSProperties => ({ height: 34, padding: '0 12px', borderRadius: 999, border: `1px solid ${on ? t.accent : t.line}`, background: on ? t.accent : t.surface, color: on ? t.accentInk : t.ink, fontSize: 13, fontWeight: 600, cursor: 'pointer', flexShrink: 0 });
    const tick = (on: boolean) => (
      <span style={{ width: 24, height: 24, borderRadius: 8, border: `2px solid ${on ? t.visited : t.muted}`, background: on ? t.visited : 'transparent', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        {on && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={t.bg} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
      </span>
    );
    const clip: ReactTypes.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
    return (
      <div role="dialog" aria-label="Your route" style={{ position: 'absolute', inset: 0, zIndex: 30, background: t.bg, display: 'flex', flexDirection: 'column', padding: '4px 16px 12px', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: headingFont, fontSize: 22, fontWeight: 800, color: t.ink }}>Your route</div>
            <div style={{ fontSize: 13, color: t.muted }}>The plane flies from top to bottom. Drag to change the order.</div>
          </div>
          <button onClick={onClose} aria-label="Close route" style={{ width: 40, height: 40, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 22, lineHeight: 1, cursor: 'pointer', flexShrink: 0 }}>×</button>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {sorts.map(([label, order]) => {
            const on = order.join() === ids.join();
            return <button key={label} aria-pressed={on} onClick={() => { sound('tap'); setOrder(order); }} style={chip(on)}>{label}</button>;
          })}
        </div>
        {home && (
          <button role="checkbox" aria-checked={plan.home} onClick={() => { sound('tap'); onChange({ ...plan, home: !plan.home }); }} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 12px', borderRadius: 12, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontSize: 14, fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
            {tick(plan.home)}<span style={clip}>Take off from home, {nameOf(home)}</span>
          </button>
        )}
        <div ref={list} className="wf-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch' } as ReactTypes.CSSProperties}>
          <div role="list" style={{ position: 'relative', height: rows.length * ROW }}>
            {/* Drawn in a fixed order, so a row that moves glides to its new place. */}
            {visits.map((v) => {
              const i = ids.indexOf(v.id), on = !off.has(v.id), held = drag?.id === v.id, name = nameOf(v.key);
              const place = rows.slice(0, i + 1).filter((r) => !off.has(r.id)).length;
              return (
                <div key={v.id} role="listitem" style={{
                  position: 'absolute', left: 0, right: 2, height: ROW - 8, top: 0, transform: `translateY(${held ? drag.top : i * ROW}px) scale(${held ? 1.02 : 1})`, transition: held ? 'none' : 'transform 180ms ease-out', zIndex: held ? 2 : 1,
                  display: 'flex', alignItems: 'center', gap: 10, paddingLeft: 12, borderRadius: 12, background: t.surface, border: `1px solid ${held ? t.accent : t.line}`, boxShadow: held ? '0 12px 26px rgba(0,0,0,.4)' : 'none',
                }}>
                  <button role="checkbox" aria-checked={on} aria-label={`${name} in the replay`} onClick={() => { sound('tap'); onChange({ ...plan, off: on ? [...plan.off, v.id] : plan.off.filter((x) => x !== v.id) }); }}
                    style={{ border: 0, background: 'none', padding: '8px 2px', cursor: 'pointer', display: 'grid' }}>{tick(on)}</button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ ...clip, fontSize: 15, fontWeight: 700, color: on ? t.ink : t.muted, textDecoration: on ? 'none' : 'line-through' }}>{name}</div>
                    <div style={{ ...clip, fontSize: 12, color: t.muted }}>{[monthName(v.month) || 'No date', v.cities.join(', ')].filter(Boolean).join(' · ')}</div>
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: t.muted, fontVariantNumeric: 'tabular-nums' }}>{on ? place : ''}</span>
                  <button aria-label={`Move ${name}. Place ${i + 1} of ${ids.length}. Use the arrow keys.`}
                    onPointerDown={(e) => {
                      e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId);
                      const box = list.current!;
                      hand.current.y = e.clientY; sound('tap');
                      setDrag({ id: v.id, grab: e.clientY - box.getBoundingClientRect().top + box.scrollTop - i * ROW, top: i * ROW });
                    }}
                    onPointerMove={(e) => { hand.current.y = e.clientY; if (held) follow(); }}
                    onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}
                    onKeyDown={(e) => { const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (by) { e.preventDefault(); move(v.id, i + by); } }}
                    style={{ alignSelf: 'stretch', width: 48, border: 0, background: 'none', color: t.muted, cursor: held ? 'grabbing' : 'grab', touchAction: 'none', display: 'grid', placeItems: 'center' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
        <button disabled={!flying} onClick={onStart} className="wf-glow" style={{ height: 48, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 16, fontWeight: 700, cursor: 'pointer', opacity: flying ? 1 : 0.5, flexShrink: 0 }}>
          {flying ? `Start replay · ${flying} ${flying === 1 ? 'trip' : 'trips'}` : 'Pick at least one place'}
        </button>
      </div>
    );
  };
}
