import { useRef, useState } from 'react';
import { useStore, setState, themeOf, countryName, COUNTRIES, continentOf, SERIF, type Theme } from '../lib/store';
import { badges, unlocked } from '../lib/badges';
import { Medal } from './AchievementsView';
import { feedback } from '../lib/feedback';

const COLORS = ['#7C5CFF', '#22E3B5', '#FF5FA2', '#FF6B3D', '#00A8E8', '#FFC93C'];

export function Avatar({ size = 48, name, avatar, color }: { size?: number; name: string; avatar: string | null; color: string }) {
  const ini = name.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || 'W';
  return avatar
    ? <img src={avatar} alt={name} width={size} height={size} style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', boxShadow: `0 0 18px ${color}88`, border: `2px solid ${color}` }} />
    : <span aria-label={name} style={{ width: size, height: size, borderRadius: '50%', background: color, color: '#0B1026', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: size * 0.36, boxShadow: `0 0 18px ${color}88`, flexShrink: 0 }}>{ini}</span>;
}

/** Shrink an uploaded photo to a small square so it stays light in storage. */
async function toThumb(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const n = 160, c = document.createElement('canvas'); c.width = n; c.height = n;
    const ctx = c.getContext('2d')!; const sz = Math.min(img.width, img.height);
    ctx.drawImage(img, (img.width - sz) / 2, (img.height - sz) / 2, sz, sz, 0, 0, n, n);
    return c.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}

/** Full-screen profile editor. Pass onDone to close it in place (used by the Me tab). */
export function ProfileView({ startEditing = false, onDone }: { startEditing?: boolean; onDone?: () => void } = {}) {
  const s = useStore(); const t = themeOf(s.theme);
  const p = s.profile; const name = s.user?.name ?? 'Traveler';
  const [edit, setEditRaw] = useState(startEditing);
  const setEdit = (v: boolean) => { setEditRaw(v); if (!v) onDone?.(); };
  const [draft, setDraft] = useState(p);
  const [err, setErr] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const earned = badges(s).filter(unlocked);
  const pinned = (p.pinned.length ? p.pinned : earned.slice(-3).map(b => b.id)).map(id => earned.find(b => b.id === id)).filter(Boolean).slice(0, 3);
  const conts = new Set(s.visited.map(continentOf).filter(c => c && c !== 'World')).size;

  const pick = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { setErr('Choose an image file.'); return; }
    try { const d = await toThumb(f); setDraft(x => ({ ...x, avatar: d })); setErr(''); } catch { setErr('That image could not be read.'); }
  };
  const save = () => { setState(st => ({ ...st, profile: { ...draft, bio: draft.bio.slice(0, 120) } })); setEdit(false); feedback('success'); };
  const togglePin = (id: string) => setDraft(d => ({ ...d, pinned: d.pinned.includes(id) ? d.pinned.filter(x => x !== id) : [...d.pinned, id].slice(-3) }));

  if (edit) {
    return (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Avatar size={72} name={name} avatar={draft.avatar} color={draft.color} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input ref={file} type="file" accept="image/*" onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} style={{ display: 'none' }} />
            <button onClick={() => file.current?.click()} style={smallBtn(t)}>Upload photo</button>
            {draft.avatar && <button onClick={() => setDraft(d => ({ ...d, avatar: null }))} style={{ ...smallBtn(t), background: 'transparent' }}>Use initials</button>}
          </div>
        </div>
        {err && <div style={{ fontSize: 12, color: t.danger }}>{err}</div>}
        <div>
          <div style={{ fontSize: 12, color: t.muted, marginBottom: 6 }}>Color</div>
          <div style={{ display: 'flex', gap: 10 }}>
            {COLORS.map(c => <button key={c} aria-label={`Color ${c}`} aria-pressed={draft.color === c} onClick={() => setDraft(d => ({ ...d, color: c }))} style={{ width: 32, height: 32, borderRadius: '50%', background: c, border: `3px solid ${draft.color === c ? t.ink : 'transparent'}`, cursor: 'pointer' }} />)}
          </div>
        </div>
        <label style={lbl(t)}>Home country
          <select value={draft.home} onChange={e => setDraft(d => ({ ...d, home: e.target.value }))} style={field(t)}>
            {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </label>
        <label style={lbl(t)}>Bio
          <input value={draft.bio} maxLength={120} onChange={e => setDraft(d => ({ ...d, bio: e.target.value }))} style={field(t)} />
          <span style={{ alignSelf: 'flex-end' }}>{draft.bio.length}/120</span>
        </label>
        <div style={{ flex: 1, minHeight: 0 }}>
          <div style={{ fontSize: 12, color: t.muted, marginBottom: 6 }}>Pin up to 3 badges</div>
          {earned.length === 0 ? <div style={{ fontSize: 13, color: t.muted }}>Earn a badge to pin it here.</div> : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {earned.slice(0, 12).map(b => {
                const on = draft.pinned.includes(b.id);
                return <button key={b.id} onClick={() => togglePin(b.id)} aria-pressed={on} style={{ fontSize: 12, padding: '6px 10px', borderRadius: 999, cursor: 'pointer', border: `1.5px solid ${on ? t.visited : t.line}`, background: on ? t.visited : t.surface, color: on ? t.bg : t.ink, fontWeight: 600 }}>{b.name}</button>;
              })}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { setDraft(p); setEdit(false); setErr(''); }} style={{ flex: 1, height: 46, borderRadius: 14, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          <button className="wf-glow" onClick={save} style={{ flex: 2, height: 46, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>Save profile</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 14, padding: '0 16px 12px' }}>
      <div className="wf-glow" style={{ borderRadius: 22, padding: 18, background: t.surface, border: `1px solid ${t.line}`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
        <Avatar size={88} name={name} avatar={p.avatar} color={p.color} />
        <div style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 800, color: t.ink }}>{name}</div>
        <div style={{ fontSize: 13, color: t.muted }}>@{s.user?.handle} · From {countryName(p.home)}</div>
        {p.bio && <div style={{ fontSize: 14, color: t.ink, lineHeight: 1.4 }}>{p.bio}</div>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
        {[[s.visited.length, 'Countries'], [conts, 'Continents'], [(s.landmarks ?? []).length, 'Landmarks'], [earned.length, 'Badges']].map(([n, l]) => (
          <div key={l as string} style={{ textAlign: 'center', padding: '10px 4px', borderRadius: 14, background: t.surface, border: `1px solid ${t.line}` }}>
            <div style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 800, color: t.ink }}>{n}</div>
            <div style={{ fontSize: 11, color: t.muted }}>{l}</div>
          </div>
        ))}
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <div style={{ fontSize: 12, color: t.muted, marginBottom: 8 }}>Pinned badges</div>
        {pinned.length === 0 ? <div style={{ fontSize: 13, color: t.muted }}>Earn badges to show them off here.</div> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {pinned.map(b => (
              <div key={b!.id} style={{ padding: 10, borderRadius: 14, background: t.surface, border: `1px solid ${t.visited}`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center' }}>
                <Medal ok c={t.visited} line={t.line} size={34} />
                <div style={{ fontSize: 12, fontWeight: 700, color: t.ink, lineHeight: 1.2 }}>{b!.name}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      <button className="wf-glow" onClick={() => { setDraft(p); setEdit(true); }} style={{ height: 46, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>Edit profile</button>
    </div>
  );
}
const lbl = (t: Theme): React.CSSProperties => ({ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted });
const field = (t: Theme): React.CSSProperties => ({ height: 40, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 12px', fontSize: 14 });
const smallBtn = (t: Theme): React.CSSProperties => ({ height: 34, padding: '0 14px', borderRadius: 10, border: `1px solid ${t.accent}`, background: t.surface, color: t.ink, fontWeight: 600, cursor: 'pointer', fontSize: 13 });
