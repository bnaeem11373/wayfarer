import { useState, type ReactNode } from 'react';
import { COUNTRIES, SERIF, type Theme } from '../../lib/store';

export const TimerBar = ({ left, total, t }: { left: number; total: number; t: Theme }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <div style={{ flex: 1, height: 6, borderRadius: 3, background: t.line, overflow: 'hidden' }}>
      <div style={{ width: `${(left / total) * 100}%`, height: '100%', background: left <= 5 ? '#FF6B6B' : t.visited, transition: 'width 1s linear' }} />
    </div>
    <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 13, fontWeight: 700, color: left <= 5 ? '#FF6B6B' : t.ink, width: 28, textAlign: 'right' }}>{left}s</span>
  </div>
);

export const Scores = ({ names, scores, turn, t }: { names: [string, string]; scores: [number, number]; turn?: 0 | 1; t: Theme }) => (
  <div style={{ display: 'flex', gap: 8 }}>
    {names.map((n, i) => (
      <div key={i} style={{ flex: 1, padding: '8px 10px', borderRadius: 12, background: t.surface, border: `1.5px solid ${turn === i ? t.visited : t.line}`, boxShadow: turn === i ? `0 0 12px ${t.visited}66` : 'none' }}>
        <div style={{ fontSize: 12, color: t.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n}</div>
        <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 700, color: t.ink, fontVariantNumeric: 'tabular-nums' }}>{scores[i]}</div>
      </div>
    ))}
  </div>
);

export const PrimaryBtn = ({ t, onClick, children, disabled }: { t: Theme; onClick: () => void; children: ReactNode; disabled?: boolean }) => (
  <button className="wf-glow" disabled={disabled} onClick={onClick} style={{ height: 44, borderRadius: 12, border: 0, background: t.accent, color: t.accentInk, fontSize: 15, fontWeight: 700, cursor: 'pointer', opacity: disabled ? 0.5 : 1, width: '100%' }}>{children}</button>
);

/** Full cover shown when the phone changes hands, so nobody sees the other player's turn. */
export const PassCover = ({ t, name, sub, onReady }: { t: Theme; name: string; sub: string; onReady: () => void }) => (
  <div style={{ position: 'absolute', inset: 0, zIndex: 30, background: t.bg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, textAlign: 'center' }}>
    <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke={t.visited} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
    <div style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 700, color: t.ink }}>Pass to {name}</div>
    <div style={{ fontSize: 14, color: t.muted }}>{sub}</div>
    <div style={{ width: '100%', maxWidth: 260 }}><PrimaryBtn t={t} onClick={onReady}>I'm {name}, start my turn</PrimaryBtn></div>
  </div>
);

/** Answers must be picked from the real country list: no typos, no made-up entries. */
export function CountryPicker({ t, exclude, onPick, disabled }: { t: Theme; exclude: string[]; onPick: (code: string) => void; disabled?: boolean }) {
  const [q, setQ] = useState('');
  const qq = q.trim().toLowerCase();
  const matches = qq ? COUNTRIES.filter(c => !exclude.includes(c.code) && c.name.toLowerCase().includes(qq))
    .sort((a, b) => (a.name.toLowerCase().startsWith(qq) ? 0 : 1) - (b.name.toLowerCase().startsWith(qq) ? 0 : 1)).slice(0, 4) : [];
  return (
    <label style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted }}>
      Your guess
      <input disabled={disabled} value={q} onChange={e => setQ(e.target.value)} placeholder="Type a country" autoComplete="off"
        style={{ height: 40, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 12px', fontSize: 15 }} />
      {matches.length > 0 && (
        <div style={{ position: 'absolute', bottom: 46, left: 0, right: 0, zIndex: 20, background: t.surface, border: `1px solid ${t.line}`, borderRadius: 10, overflow: 'hidden', boxShadow: '0 -10px 24px rgba(0,0,0,.35)' }}>
          {matches.map(c => (
            <button key={c.code} onClick={() => { onPick(c.code); setQ(''); }} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', border: 0, borderTop: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontSize: 14, cursor: 'pointer' }}>{c.name}</button>
          ))}
        </div>
      )}
    </label>
  );
}
