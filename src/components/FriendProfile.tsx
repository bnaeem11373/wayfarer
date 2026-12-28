import { useState } from 'react';
import { useStore, themeOf, countryName, COUNTRIES, SERIF, type Friend, type Theme } from '../lib/store';
import { loadGames } from '../lib/badges';
import { shuffle } from './games/geo';
import { GamesPanel } from './games/GamesPanel';
import { api } from '../lib/backend';

const PRESET: Record<string, string[]> = {
  'maya.roams': ['us', 'mx', 'br', 'ar', 'pe', 'cl', 'co', 'es', 'pt', 'fr', 'it', 'gr', 'tr', 'ma', 'eg', 'ae', 'th', 'vn', 'jp', 'au', 'nz', 'is', 'cr'],
  'jkimtravels': ['kr', 'jp', 'cn', 'th', 'vn', 'sg', 'my', 'id', 'ph', 'us', 'ca', 'gb', 'fr', 'de', 'it', 'au', 'ae'],
  'sam_outbound': ['in', 'ae', 'gb', 'us', 'ca', 'np', 'lk', 'th', 'sg'],
  'lena.atlas': ['de', 'at', 'ch', 'fr', 'it', 'es', 'pt', 'nl', 'be', 'dk', 'se', 'no', 'fi', 'is', 'ie', 'gb', 'pl', 'cz', 'hu', 'hr', 'gr', 'tr', 'eg', 'ma', 'za', 'ke', 'tz', 'us', 'ca', 'mx', 'jp'],
};
/** Sample friend data until real accounts exist: a stable country list matching their count. */
export function friendCountries(f: Friend): string[] {
  const p = PRESET[f.handle];
  if (p) return p.slice(0, f.visited);
  let seed = 0; for (const ch of f.handle) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  return shuffle(COUNTRIES.map(c => c.code), seed).slice(0, f.visited);
}

export function FriendProfile({ friend, onBack }: { friend: Friend; onBack: () => void }) {
  const s = useStore(); const t = themeOf(s.theme);
  const [playing, setPlaying] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const theirs = friendCountries(friend);
  const both = theirs.filter(c => s.visited.includes(c));
  const onlyThem = theirs.filter(c => !s.visited.includes(c));
  const onlyMe = s.visited.filter(c => !theirs.includes(c));
  const wishMatch = s.wish.filter(c => theirs.includes(c));
  const games = loadGames().filter(g => g.vs === friend.name);
  const w = games.filter(g => g.me > g.them).length, l = games.filter(g => g.me < g.them).length;

  if (playing) return <div style={{ position: 'absolute', inset: 0, background: t.bg, display: 'flex', flexDirection: 'column', padding: '0 0 0' }}><GamesPanel initialOpp={friend.name} /></div>;

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 5, background: t.bg, display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button onClick={onBack} aria-label="Back to friends" style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <span style={{ width: 48, height: 48, borderRadius: '50%', background: t.accent, color: t.accentInk, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 17, boxShadow: `0 0 16px ${t.accent}88` }}>
          {friend.name.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase()}
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 700, color: t.ink }}>{friend.name}</div>
          <div style={{ fontSize: 12, color: t.muted }}>@{friend.handle} · {friend.visited} countries</div>
        </div>
      </div>

      <Venn t={t} me={onlyMe.length} both={both.length} them={onlyThem.length} name={friend.name.split(' ')[0]} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <Box t={t} title="Been there together" list={both} empty="No countries in common yet" c={t.visited} />
        <Box t={t} title={`Only ${friend.name.split(' ')[0]} has been`} list={onlyThem} empty="You've been everywhere they have" c={t.wish} />
      </div>
      <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 14, padding: 10, fontSize: 13, color: t.ink }}>
        {wishMatch.length
          ? <><b style={{ color: t.wish }}>Ask {friend.name.split(' ')[0]} about:</b> {wishMatch.slice(0, 4).map(countryName).join(', ')} (on your wish list, they've been)</>
          : <span style={{ color: t.muted }}>None of your wish-list places overlap with {friend.name.split(' ')[0]}'s trips yet.</span>}
      </div>

      <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 14, padding: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, color: t.muted }}>Head to head</div>
          <div style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 700, color: t.ink, fontVariantNumeric: 'tabular-nums' }}>
            <span style={{ color: t.visited }}>{w}</span> – <span style={{ color: '#FF6B6B' }}>{l}</span>
            <span style={{ fontSize: 12, color: t.muted, fontFamily: 'inherit', fontWeight: 400, marginLeft: 8 }}>{games.length} games</span>
          </div>
        </div>
        <button className="wf-glow" onClick={() => setPlaying(true)} style={{ height: 42, padding: '0 16px', borderRadius: 12, border: 0, background: t.accent, color: t.accentInk, fontWeight: 700, cursor: 'pointer' }}>Challenge</button>
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 11, color: t.muted }}>Friend trips are sample data until online accounts are connected.</span>
        {confirmRemove
          ? <button onClick={() => { void api.friends.remove(friend.handle).then(onBack); }} style={{ flexShrink: 0, border: 0, background: 'none', color: '#FF6B6B', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: 0 }}>Tap to confirm</button>
          : <button onClick={() => { setConfirmRemove(true); setTimeout(() => setConfirmRemove(false), 4000); }} style={{ flexShrink: 0, border: 0, background: 'none', color: t.muted, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>Remove friend</button>}
      </div>
    </div>
  );
}

function Venn({ t, me, both, them, name }: { t: Theme; me: number; both: number; them: number; name: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <svg width="300" height="130" viewBox="0 0 300 130" role="img" aria-label={`You only: ${me}, both: ${both}, ${name} only: ${them}`}>
        <circle cx="115" cy="65" r="60" fill={t.accent} fillOpacity="0.35" stroke={t.accent} strokeWidth="2" />
        <circle cx="185" cy="65" r="60" fill={t.wish} fillOpacity="0.35" stroke={t.wish} strokeWidth="2" />
        <text x="82" y="62" textAnchor="middle" fontSize="24" fontWeight="700" fill={t.ink}>{me}</text>
        <text x="82" y="82" textAnchor="middle" fontSize="11" fill={t.muted}>Only you</text>
        <text x="150" y="62" textAnchor="middle" fontSize="26" fontWeight="700" fill={t.ink}>{both}</text>
        <text x="150" y="82" textAnchor="middle" fontSize="11" fill={t.ink}>Both</text>
        <text x="218" y="62" textAnchor="middle" fontSize="24" fontWeight="700" fill={t.ink}>{them}</text>
        <text x="218" y="82" textAnchor="middle" fontSize="11" fill={t.muted}>Only {name.slice(0, 8)}</text>
      </svg>
    </div>
  );
}
const Box = ({ t, title, list, empty, c }: { t: Theme; title: string; list: string[]; empty: string; c: string }) => (
  <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 14, padding: 10, minHeight: 118 }}>
    <div style={{ fontSize: 12, color: t.muted, marginBottom: 6 }}>{title} <b style={{ color: t.ink }}>{list.length}</b></div>
    {list.length === 0 ? <div style={{ fontSize: 12, color: t.muted }}>{empty}</div> : (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {list.slice(0, 6).map(x => <span key={x} style={{ fontSize: 11, padding: '3px 7px', borderRadius: 999, border: `1px solid ${c}`, color: t.ink }}>{countryName(x)}</span>)}
        {list.length > 6 && <span style={{ fontSize: 11, color: t.muted, padding: '3px 2px' }}>+{list.length - 6} more</span>}
      </div>
    )}
  </div>
);
