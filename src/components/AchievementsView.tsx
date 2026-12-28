import { useState } from 'react';
import { useStore, themeOf, SERIF, type Theme } from '../lib/store';
import { badges, unlocked, type BadgeGroup } from '../lib/badges';
import { Seg } from './PlacesView';

const GROUPS: BadgeGroup[] = ['Travel', 'Regions', 'Landmarks', 'Games', 'Social'];
const SHORT: Record<BadgeGroup, string> = { Travel: 'Travel', Regions: 'Regions', Landmarks: 'Sights', Games: 'Games', Social: 'Social' };
const PER_PAGE = 6;

export function AchievementsView() {
  const s = useStore(); const t = themeOf(s.theme);
  const [group, setGroupRaw] = useState<BadgeGroup>('Travel');
  const [page, setPage] = useState(0);
  const setGroup = (g: BadgeGroup) => { setGroupRaw(g); setPage(0); };
  const all = badges(s);
  const inGroup = all.filter(b => b.group === group);
  const pages = Math.max(1, Math.ceil(inGroup.length / PER_PAGE));
  const pg = Math.min(page, pages - 1);
  const items = inGroup.slice(pg * PER_PAGE, pg * PER_PAGE + PER_PAGE);
  const done = all.filter(unlocked).length;
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '0 16px', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ flex: 1, height: 6, borderRadius: 3, background: t.line, overflow: 'hidden' }}>
          <div style={{ width: `${(done / all.length) * 100}%`, height: '100%', background: t.visited, boxShadow: `0 0 8px ${t.visited}` }} />
        </div>
        <span style={{ fontSize: 13, color: t.muted }}><b style={{ color: t.ink }}>{done}</b> of {all.length} unlocked</span>
      </div>
      <Seg<BadgeGroup> t={t} value={group} onChange={setGroup} items={GROUPS.map(g => [g, SHORT[g]] as [BadgeGroup, string])} />
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: 'minmax(0, 118px)', alignContent: 'start', gap: 10 }}>
        {items.map(i => {
          const ok = unlocked(i); const pct = Math.min(1, i.cur / i.goal);
          return (
            <div key={i.id} style={{ background: t.surface, border: `1px solid ${ok ? t.visited : t.line}`, boxShadow: ok ? `0 0 14px ${t.visited}44` : 'none', borderRadius: 14, padding: 10, display: 'flex', flexDirection: 'column', gap: 6, minHeight: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Medal ok={ok} c={t.visited} line={t.line} />
                <div style={{ fontFamily: SERIF, fontSize: 14, color: t.ink, fontWeight: 700, lineHeight: 1.2 }}>{i.name}</div>
              </div>
              <div style={{ fontSize: 12, color: t.muted, lineHeight: 1.3 }}>{i.desc}</div>
              <div style={{ marginTop: 'auto' }}>
                <div style={{ height: 4, background: t.line, borderRadius: 2 }}><div style={{ width: `${pct * 100}%`, height: 4, borderRadius: 2, background: t.visited }} /></div>
                <div style={{ fontSize: 11, color: ok ? t.visited : t.muted, marginTop: 3, fontWeight: ok ? 700 : 400 }}>{ok ? 'Unlocked' : `${Math.min(i.cur, i.goal)}/${i.goal}`}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 34, marginBottom: 8 }}>
        <span style={{ fontSize: 12, color: t.muted }}>{inGroup.filter(unlocked).length} of {inGroup.length} in {group}</span>
        {pages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: t.ink }}>
            <button disabled={pg === 0} onClick={() => setPage(pg - 1)} aria-label="Previous page" style={pgBtn(t, pg === 0)}>‹</button>
            {pg + 1} / {pages}
            <button disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)} aria-label="Next page" style={pgBtn(t, pg >= pages - 1)}>›</button>
          </div>
        )}
      </div>
    </div>
  );
}
const pgBtn = (t: Theme, dis: boolean): React.CSSProperties => ({ width: 30, height: 30, borderRadius: 8, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, opacity: dis ? 0.4 : 1, cursor: 'pointer', fontSize: 18, lineHeight: 1 });
export const Medal = ({ ok, c, line, size = 30 }: { ok: boolean; c: string; line: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ flexShrink: 0 }}>
    <circle cx="20" cy="20" r="17" fill={ok ? c : 'none'} stroke={ok ? c : line} strokeWidth="3" />
    <path d="M20 10l3 6.2 6.8 1-4.9 4.8 1.2 6.8L20 25.6l-6.1 3.2 1.2-6.8-4.9-4.8 6.8-1z" fill={ok ? '#fff' : line} />
  </svg>
);
