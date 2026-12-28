import { useState } from 'react';
import { useStore, themeOf, countryName, SERIF, type Theme } from '../lib/store';
import { LANDMARKS, REGIONS, type Landmark, type LandmarkKind, type LandmarkRegion } from '../lib/landmarks';
import { api } from '../lib/backend';

const PAGE = 6;
type Filter = 'All' | LandmarkRegion;

const KindIcon = ({ kind, c }: { kind: LandmarkKind; c: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {kind === 'nature' && <><path d="M3 20l6-11 4 7 3-4 5 8z" /><circle cx="17" cy="6" r="2" /></>}
    {kind === 'ancient' && <><path d="M4 9h16M5 9l7-5 7 5M6 9v9M10 9v9M14 9v9M18 9v9M4 20h16" /></>}
    {kind === 'built' && <><path d="M12 3l2 6h-4zM9 9h6l2 11H7z" /><path d="M8.5 15h7" /></>}
  </svg>
);

export function LandmarksPanel() {
  const s = useStore(); const t = themeOf(s.theme);
  const [filter, setFilter] = useState<Filter>('All');
  const [page, setPage] = useState(0);
  const [undo, setUndo] = useState<Landmark | null>(null);
  const seen = new Set(s.landmarks ?? []);
  const REG_ORDER = ['Africa', 'Americas', 'Asia', 'Europe', 'Oceania'];
  const list = LANDMARKS.filter(l => filter === 'All' || l.region === filter)
    .sort((a, b) => REG_ORDER.indexOf(a.region) - REG_ORDER.indexOf(b.region) || a.name.localeCompare(b.name));
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const p = Math.min(page, pages - 1);
  const shown = list;
  const total = LANDMARKS.length, mine = LANDMARKS.filter(l => seen.has(l.id)).length;

  const toggle = (l: Landmark) => {
    const on = !seen.has(l.id);
    void api.places.setLandmark(l.id, on);
    setUndo(on ? null : l);
  };

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ flex: 1, height: 6, borderRadius: 3, background: t.line, overflow: 'hidden' }}>
          <div style={{ width: `${(mine / total) * 100}%`, height: '100%', background: t.visited, boxShadow: `0 0 8px ${t.visited}` }} />
        </div>
        <span style={{ fontSize: 13, color: t.muted }}><b style={{ color: t.ink }}>{mine}</b> of {total} seen</span>
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        {(['All', ...REGIONS] as Filter[]).map(r => (
          <button key={r} onClick={() => { setFilter(r); setPage(0); }} style={{ flex: r === 'All' ? 0.7 : 1, height: 32, padding: 0, borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer', border: `1.5px solid ${filter === r ? t.accent : t.line}`, background: filter === r ? t.accent : t.surface, color: filter === r ? t.accentInk : t.ink }}>
            {r === 'Americas' ? 'Amer.' : r === 'Oceania' ? 'Ocea.' : r}
          </button>
        ))}
      </div>
      <div className="wf-scroll" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}>
        {shown.map((l, i) => {
          const on = seen.has(l.id);
          return (
            <button key={l.id} onClick={() => toggle(l)} aria-pressed={on} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0', border: 0, borderTop: i ? `1px solid ${t.line}` : 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', font: 'inherit', width: '100%' }}>
              <span style={{ width: 36, height: 36, borderRadius: 10, flexShrink: 0, display: 'grid', placeItems: 'center', background: on ? t.visited : t.surface, border: `1px solid ${on ? t.visited : t.line}`, boxShadow: on ? `0 0 10px ${t.visited}77` : 'none' }}>
                <KindIcon kind={l.kind} c={on ? t.bg : t.muted} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontFamily: SERIF, fontSize: 15, color: t.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.name}</span>
                  {l.wonder && <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 999, background: '#FFC93C', color: '#2A1E00', flexShrink: 0 }}>Wonder</span>}
                </span>
                <span style={{ display: 'block', fontSize: 12, color: t.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.place}, {countryName(l.country)}</span>
              </span>
              <Check on={on} t={t} />
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 36, paddingBottom: 6 }}>
        {undo ? (
          <span style={{ fontSize: 13, color: t.ink }}>Unmarked {undo.name}.{' '}
            <button onClick={() => { void api.places.setLandmark(undo.id, true); setUndo(null); }} style={{ border: 0, background: 'none', color: t.visited, fontWeight: 700, cursor: 'pointer', padding: 0 }}>Undo</button>
          </span>
        ) : <span style={{ fontSize: 12, color: t.muted }}>Tap a sight to mark it seen</span>}
      </div>
    </div>
  );
}
const Check = ({ on, t }: { on: boolean; t: Theme }) => (
  <span style={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center', border: `2px solid ${on ? t.visited : t.line}`, background: on ? t.visited : 'transparent' }}>
    {on && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={t.bg} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
  </span>
);
const pg = (t: Theme, dis: boolean): React.CSSProperties => ({ width: 30, height: 30, borderRadius: 8, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, opacity: dis ? 0.4 : 1, cursor: 'pointer', fontSize: 18, lineHeight: 1 });
