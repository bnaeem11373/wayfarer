import { useState } from 'react';
import { useStore, themeOf, continentOf, countryName, SERIF, type Theme } from '../lib/store';
import { api } from '../lib/backend';
import { badges as allBadges, unlocked } from '../lib/badges';
import { IconGlobe, IconList, IconUsers, IconTrophy } from './Icons';
import { Avatar } from './ProfileView';
import { Medal } from './AchievementsView';

type Go = (tab: 'map' | 'places' | 'friends' | 'awards' | 'settings' | 'stats' | 'profile') => void;

/** Home = your profile card + stats + shortcuts. */
export function HomeView({ go }: { go: Go }) {
  const [confirmOut, setConfirmOut] = useState(false);
  const s = useStore(); const t = themeOf(s.theme);
  const p = s.profile; const name = s.user?.name ?? 'Traveler';
  const v = s.visited.length;
  const conts = new Set(s.visited.map(continentOf).filter(c => c && c !== 'World')).size;
  const rank = [...s.friends.map(f => f.visited), v].sort((a, b) => b - a).indexOf(v) + 1;
  const bl = allBadges(s);
  const earned = bl.filter(unlocked);
  const pinned = (p.pinned.length ? p.pinned : earned.slice(-3).map(b => b.id)).map(id => earned.find(b => b.id === id)).filter(Boolean).slice(0, 3);
  const pct = Math.round((v / 195) * 100);
  const thisYear = new Date().getFullYear();
  const yearNew = Object.values(s.visitedAt ?? {}).filter(ts => new Date(ts).getFullYear() === thisYear).length;

  const tiles = [
    { id: 'map' as const, l: 'World map', d: `${pct}% of the world`, I: IconGlobe, c: t.accent },
    { id: 'places' as const, l: 'My places', d: `${v} traveled · ${s.wish.length} to go`, I: IconList, c: t.visited },
    { id: 'friends' as const, l: 'Friends', d: `Rank #${rank} of ${s.friends.length + 1}`, I: IconUsers, c: t.wish },
    { id: 'awards' as const, l: 'Achievements', d: `${earned.length} of ${bl.length} unlocked`, I: IconTrophy, c: t.visited },
  ];

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 12px' }}>
      {/* Profile card */}
      <div className="wf-glow" style={{ borderRadius: 22, padding: 14, background: t.surface, border: `1px solid ${t.line}`, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Avatar size={68} name={name} avatar={p.avatar} color={p.color} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 800, color: t.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
            <div style={{ fontSize: 12, color: t.muted }}>@{s.user?.handle} · From {countryName(p.home)}</div>
            {p.bio && <div style={{ fontSize: 13, color: t.ink, marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.bio}</div>}
          </div>
          <button onClick={() => go('profile')} style={{ flexShrink: 0, height: 32, padding: '0 12px', borderRadius: 10, border: `1px solid ${t.accent}`, background: 'transparent', color: t.ink, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>Edit</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          {[[v, 'Countries'], [conts, 'Continents'], [(s.landmarks ?? []).length, 'Landmarks'], [earned.length, 'Badges']].map(([n, l]) => (
            <div key={l as string} style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 800, color: t.ink, fontVariantNumeric: 'tabular-nums' }}>{n}</div>
              <div style={{ fontSize: 11, color: t.muted }}>{l}</div>
            </div>
          ))}
        </div>
        {pinned.length > 0 && (
          <div style={{ display: 'flex', gap: 6, borderTop: `1px solid ${t.line}`, paddingTop: 10 }}>
            {pinned.map(b => (
              <span key={b!.id} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 999, border: `1px solid ${t.visited}` }}>
                <Medal ok c={t.visited} line={t.line} size={18} />
                <span style={{ fontSize: 11, fontWeight: 700, color: t.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b!.name}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Shortcuts */}
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: '1fr', gap: 10 }}>
        {tiles.map(({ id, l, d, I, c }) => (
          <button key={id} onClick={() => go(id)} style={{ textAlign: 'left', borderRadius: 18, border: `1px solid ${t.line}`, background: t.surface, padding: 12, cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 0, gap: 6 }}>
            <span style={{ width: 40, height: 40, borderRadius: 13, display: 'grid', placeItems: 'center', background: c, color: t.bg, boxShadow: `0 0 16px ${c}99` }}><I s={22} /></span>
            <span>
              <span style={{ display: 'block', fontFamily: SERIF, fontSize: 16, fontWeight: 800, color: t.ink }}>{l}</span>
              <span style={{ display: 'block', fontSize: 12, color: t.muted, marginTop: 2 }}>{d}</span>
            </span>
          </button>
        ))}
      </div>

      <button onClick={() => go('stats')} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 16, border: `1px solid ${t.accent}`, background: t.surface, cursor: 'pointer', textAlign: 'left' }}>
        <span className="wf-title" style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 800 }}>{thisYear}</span>
        <span style={{ flex: 1 }}>
          <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: t.ink }}>Stats and year in review</span>
          <span style={{ display: 'block', fontSize: 12, color: t.muted }}>{yearNew} new {yearNew === 1 ? 'country' : 'countries'} this year</span>
        </span>
        <Chevron t={t} />
      </button>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => go('settings')} style={{ flex: 1, height: 40, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>Settings</button>
        {confirmOut
          ? <button onClick={() => { void api.auth.signOut(); }} style={{ flex: 1, height: 40, borderRadius: 12, border: 0, background: '#FF6B6B', color: '#1A0505', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Tap to log out</button>
          : <button onClick={() => { setConfirmOut(true); setTimeout(() => setConfirmOut(false), 4000); }} style={{ flex: 1, height: 40, borderRadius: 12, border: '1px solid #FF6B6B66', background: 'transparent', color: '#FF6B6B', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Log out</button>}
      </div>
    </div>
  );
}
const Chevron = ({ t }: { t: Theme }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg>
);
