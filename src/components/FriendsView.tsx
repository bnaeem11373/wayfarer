import { useState } from 'react';
import { useStore, themeOf, SERIF } from '../lib/store';
import { api, errMsg } from '../lib/backend';
import { Seg } from './PlacesView';
import { IconPlus, IconX } from './Icons';
import { GamesPanel } from './games/GamesPanel';
import { FriendProfile } from './FriendProfile';

export function FriendsView() {
  const s = useStore(); const t = themeOf(s.theme);
  const [tab, setTab] = useState<'board' | 'friends' | 'games'>('board');
  const [handle, setHandle] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [profile, setProfile] = useState<string | null>(null);
  const me = { handle: s.user?.handle ?? 'you', name: `${s.user?.name ?? 'You'} (you)`, visited: s.visited.length, me: true };
  const board = [...s.friends.map(f => ({ ...f, me: false })), me].sort((a, b) => b.visited - a.visited);
  const open = s.friends.find(f => f.handle === profile);

  const add = async () => {
    try {
      const row = await api.friends.add(handle);
      setHandle(''); setMsg({ ok: true, text: `Friend request sent to @${row.handle}.` });
    } catch (e) { setMsg({ ok: false, text: errMsg(e) }); }
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, padding: '0 16px', position: 'relative' }}>
      {open && <FriendProfile friend={open} onBack={() => setProfile(null)} />}
      <Seg<'board' | 'friends' | 'games'> t={t} value={tab} onChange={setTab} items={[['board', 'Leaderboard'], ['games', 'Games'], ['friends', 'Add']]} />
      {tab === 'games' ? <GamesPanel /> : tab === 'board' ? (
        <div className="wf-scroll" style={{ flex: 1, minHeight: 0, marginTop: 8, overflowY: 'auto' }}>
          {board.map((f, i) => (
            <button key={f.handle} onClick={() => !f.me && setProfile(f.handle)} disabled={f.me} style={{ width: '100%', textAlign: 'left', font: 'inherit', cursor: f.me ? 'default' : 'pointer', border: 0, display: 'flex', alignItems: 'center', gap: 12, padding: '12px 4px', borderTop: i ? `1px solid ${t.line}` : 'none', background: f.me ? t.surface : 'transparent', borderRadius: f.me ? 10 : 0 }}>
              <span style={{ width: 24, fontFamily: SERIF, fontSize: 20, color: i < 3 ? t.visited : t.muted, fontWeight: 700, textAlign: 'center' }}>{i + 1}</span>
              <Avatar name={f.name} c={t.accent} ink={t.accentInk} />
              <div style={{ flex: 1 }}>
                <div style={{ color: t.ink, fontWeight: 600, fontSize: 15 }}>{f.name}</div>
                <div style={{ color: t.muted, fontSize: 12 }}>@{f.handle}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: t.ink, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{f.visited}</div>
                <div style={{ color: t.muted, fontSize: 11 }}>countries</div>
              </div>
              {!f.me && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg>}
            </button>
          ))}
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, marginTop: 12, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted }}>
              Friend's handle
              <input value={handle} onChange={e => { setHandle(e.target.value); setMsg(null); }} onKeyDown={e => e.key === 'Enter' && add()} placeholder="@username" style={{ height: 38, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 12px', fontSize: 14 }} />
            </label>
            <button onClick={add} aria-label="Add friend" style={{ alignSelf: 'flex-end', width: 42, height: 38, borderRadius: 10, border: 0, background: t.accent, color: t.accentInk, cursor: 'pointer', display: 'grid', placeItems: 'center' }}><IconPlus s={20} /></button>
          </div>
          <div style={{ minHeight: 20, fontSize: 12, marginTop: 6, color: msg ? (msg.ok ? t.ink : t.danger) : t.muted }}>{msg?.text ?? ''}</div>
          <div style={{ fontSize: 12, color: t.muted, margin: '8px 0 4px' }}>Your friends ({s.friends.length})</div>
          <div className="wf-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {s.friends.map((f, i) => (
            <button key={f.handle} onClick={() => setProfile(f.handle)} style={{ width: '100%', font: 'inherit', textAlign: 'left', border: 0, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0', borderTop: i ? `1px solid ${t.line}` : 'none' }}>
              <Avatar name={f.name} c={t.wish} ink="#10202F" />
              <div style={{ flex: 1, minWidth: 0, color: t.ink, fontSize: 14 }}>
                <span style={{ fontWeight: 600 }}>{f.name}</span>{' '}
                <span style={{ color: t.muted, fontSize: 12 }}>@{f.handle}</span>
              </div>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg>
            </button>
          ))}
          </div>
        </div>
      )}
    </div>
  );
}
const Avatar = ({ name, c, ink }: { name: string; c: string; ink: string }) => (
  <span style={{ width: 36, height: 36, borderRadius: '50%', background: c, color: ink, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 13 }}>
    {name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
  </span>
);
