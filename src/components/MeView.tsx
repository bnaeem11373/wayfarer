import { useState } from 'react';
import { useStore, themeOf, continentOf, countryName, SERIF, type Theme } from '../lib/store';
import { badges as allBadges, unlocked } from '../lib/badges';
import { Avatar, ProfileView } from './ProfileView';
import { Medal } from './AchievementsView';
import { coverById, PassportCover } from './passport/covers';
import { feedback } from '../lib/feedback';

type Go = (tab: 'awards' | 'stats' | 'passport' | 'settings') => void;

/**
 * Me = your profile (edit in place) + Passport, Awards, Stats.
 * Replaces the old Home + Profile + Awards tabs.
 */
export function MeView({ go, onShare, startEditing, onEditDone }: { go: Go; onShare: () => void; startEditing?: boolean; onEditDone?: () => void }) {
  const s = useStore(); const t = themeOf(s.theme);
  const [editing, setEditing] = useState(!!startEditing);
  const p = s.profile; const name = s.user?.name ?? 'Traveler';
  const v = s.visited.length;
  const conts = new Set(s.visited.map(continentOf).filter(c => c && c !== 'World')).size;
  const bl = allBadges(s); const earned = bl.filter(unlocked);
  const pinned = (p.pinned.length ? p.pinned : earned.slice(-3).map(b => b.id)).map(id => earned.find(b => b.id === id)).filter(Boolean).slice(0, 3);
  const cover = coverById(p.passportCover);
  const yearNew = Object.values(s.visitedAt ?? {}).filter(ts => new Date(ts).getFullYear() === new Date().getFullYear()).length;

  if (editing) return <ProfileView startEditing onDone={() => { setEditing(false); onEditDone?.(); }} />;

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 12px' }}>
      {/* Profile card: tap the pencil to edit right here */}
      <div className="wf-glass" style={{ borderRadius: 24, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button onClick={() => { setEditing(true); feedback('tap'); }} aria-label="Change photo" style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', position: 'relative' }}>
            <Avatar size={72} name={name} avatar={p.avatar} color={p.color} />
            <span style={{ position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: '50%', background: t.accent, color: t.accentInk, display: 'grid', placeItems: 'center', border: `2px solid ${t.surface}` }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>
            </span>
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 800, color: t.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
            <div style={{ fontSize: 12, color: t.muted }}>@{s.user?.handle} · {countryName(p.home)}</div>
            <button onClick={() => setEditing(true)} style={{ border: 0, background: 'none', padding: 0, marginTop: 3, cursor: 'pointer', textAlign: 'left', fontSize: 13, color: p.bio ? t.ink : t.muted, maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>
              {p.bio || 'Add a short bio'}
            </button>
          </div>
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
          <div style={{ display: 'flex', gap: 6 }}>
            {pinned.map(b => (
              <span key={b!.id} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 999, border: `1px solid ${t.visited}` }}>
                <Medal ok c={t.visited} line={t.line} size={18} />
                <span style={{ fontSize: 11, fontWeight: 700, color: t.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b!.name}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Passport: the hero card */}
      <button onClick={() => go('passport')} className="wf-glow" aria-label="Open my passport"
        style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', gap: 16, padding: 16, borderRadius: 24, border: `1px solid ${cover.foil}66`, background: cover.bg, cursor: 'pointer', textAlign: 'left', overflow: 'hidden' }}>
        <span style={{ transform: 'rotate(-6deg)', flexShrink: 0 }}><PassportCover cover={cover} name={name} width={86} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 12, letterSpacing: '0.16em', fontWeight: 800, color: cover.foil }}>PASSPORT</span>
          <span style={{ display: 'block', fontFamily: SERIF, fontSize: 30, fontWeight: 800, color: '#FFF8E7', lineHeight: 1.1 }}>{v} {v === 1 ? 'stamp' : 'stamps'}</span>
          <span style={{ display: 'block', fontSize: 12, color: '#E9DFC6', marginTop: 4 }}>Tap to open · {cover.name} cover</span>
        </span>
      </button>

      {/* Two shortcuts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Tile t={t} onClick={() => go('awards')} title="Awards" sub={`${earned.length} of ${bl.length}`} c={t.visited}
          icon={<path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8 20h8" />} />
        <Tile t={t} onClick={() => go('stats')} title="Stats" sub={`${yearNew} new this year`} c={t.accent}
          icon={<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />} />
      </div>
      <button onClick={onShare} style={{ height: 44, borderRadius: 14, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontWeight: 700, fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5" /></svg>
        Share my travel card
      </button>
    </div>
  );
}

const Tile = ({ t, onClick, title, sub, c, icon }: { t: Theme; onClick: () => void; title: string; sub: string; c: string; icon: React.ReactNode }) => (
  <button onClick={onClick} className="wf-glass" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 12, borderRadius: 18, cursor: 'pointer', textAlign: 'left' }}>
    <span style={{ width: 40, height: 40, borderRadius: 13, display: 'grid', placeItems: 'center', background: c, color: t.bg, boxShadow: `0 0 16px ${c}99`, flexShrink: 0 }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{icon}</svg>
    </span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', fontFamily: SERIF, fontSize: 16, fontWeight: 800, color: t.ink }}>{title}</span>
      <span style={{ display: 'block', fontSize: 12, color: t.muted }}>{sub}</span>
    </span>
  </button>
);
