import { useEffect, useRef, useState } from 'react';
import type { Theme } from '../lib/store';
import { Avatar } from './ProfileView';
import { IconGear } from './Icons';
import { feedback } from '../lib/feedback';

/** The avatar at the top right opens a small menu: Settings, Edit profile, Log out (with confirm). */
export function ProfileMenu({ t, name, avatar, color, onSettings, onEdit, onLogout }: {
  t: Theme; name: string; avatar: string | null; color: string;
  onSettings: () => void; onEdit: () => void; onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) { setOpen(false); setConfirm(false); } };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); setConfirm(false); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const pick = (fn: () => void) => { setOpen(false); setConfirm(false); feedback('tap'); fn(); };
  const row: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '12px 14px', border: 0, background: 'none', color: t.ink, fontSize: 15, fontWeight: 600, cursor: 'pointer', textAlign: 'left' };
  const ic = (d: React.ReactNode) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
  const first = name.split(' ')[0] || 'you';
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => { setOpen(o => !o); setConfirm(false); feedback('tap'); }} aria-label="Account menu" aria-haspopup="menu" aria-expanded={open}
        style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', borderRadius: '50%', boxShadow: open ? `0 0 0 3px ${t.accent}55` : 'none' }}>
        <Avatar size={36} name={name} avatar={avatar} color={color} />
      </button>
      {open && (
        <div role="menu" style={{ position: 'absolute', right: 0, top: 44, zIndex: 50, width: 230, background: t.surface, border: `1px solid ${t.line}`, borderRadius: 16, boxShadow: '0 12px 32px rgba(0,0,0,0.28)', overflow: 'hidden', animation: 'wfMenuIn 140ms ease-out' }}>
          <style>{'@keyframes wfMenuIn{from{opacity:0;transform:translateY(-6px) scale(.97)}to{opacity:1;transform:none}}'}</style>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderBottom: `1px solid ${t.line}` }}>
            <Avatar size={32} name={name} avatar={avatar} color={color} />
            <div style={{ minWidth: 0 }}><div style={{ fontWeight: 800, color: t.ink, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div><div style={{ fontSize: 12, color: t.muted }}>Signed in</div></div>
          </div>
          <button role="menuitem" style={row} onClick={() => pick(onEdit)}>{ic(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>)}Edit profile</button>
          <button role="menuitem" style={{ ...row, borderTop: `1px solid ${t.line}` }} onClick={() => pick(onSettings)}><IconGear s={18} />Settings</button>
          {!confirm ? (
            <button role="menuitem" style={{ ...row, borderTop: `1px solid ${t.line}`, color: t.danger }} onClick={() => { setConfirm(true); feedback('tap'); }}>
              {ic(<><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4M6 12h10" /></>)}Log out
            </button>
          ) : (
            <div style={{ borderTop: `1px solid ${t.line}`, padding: '10px 14px' }}>
              <div style={{ fontSize: 13, color: t.ink, marginBottom: 8 }}>Log out of {first}?</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => setConfirm(false)} style={{ flex: 1, height: 36, borderRadius: 10, border: `1px solid ${t.line}`, background: 'none', color: t.ink, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
                <button onClick={() => pick(onLogout)} style={{ flex: 1, height: 36, borderRadius: 10, border: 0, background: t.danger, color: t.dark ? '#1A0505' : '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>Log out</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
