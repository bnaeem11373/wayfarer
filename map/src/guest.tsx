/** The guest: a map without an account, that stays on this device. Choosing it again asks what to do with the map from last time. */
import type * as ReactTypes from 'react';
import type { AppTheme } from './palettes';

interface Deps { React: typeof ReactTypes; headingFont: string; sound(name: string): void; nameOf(code: string): string; /** Opens the guest account, with whatever is saved for it. */ enter(): void }

const MAP = 'wayfarer.v1.guest';
/** What is left from an earlier visit, in words. Nothing when that map is empty. */
function left(nameOf: (code: string) => string) {
  try {
    const old = JSON.parse(localStorage.getItem(MAP) ?? 'null'), n = (list: unknown) => (Array.isArray(list) ? list.length : 0);
    if (!old) return '';
    const been = n(old.visited), rest = n(old.wish) + n(old.landmarks) + n(old.states) + Object.values(old.trips ?? {}).filter(n).length;
    if (been === 1) return `${nameOf(old.visited[0])} is marked as traveled on it.`;
    if (been) return `${been} countries are marked as traveled on it.`;
    return rest || old.profile?.home || old.profile?.avatar ? 'It has places you saved.' : '';
  } catch { return ''; }
}
/** Takes away all that was saved for the guest. Accounts on this device keep theirs. */
function clear() {
  try { for (const key of Object.keys(localStorage)) if (/^wayfarer\..+\.guest$/.test(key)) localStorage.removeItem(key); } catch { /* private mode: nothing was saved */ }
}

export function makeGuest({ React, headingFont, sound, nameOf, enter }: Deps) {
  const { useEffect, useState } = React;
  const wide: ReactTypes.CSSProperties = { width: '100%', minHeight: 48, borderRadius: 14, fontSize: 16, fontWeight: 700, cursor: 'pointer' };

  /** On the page to sign up. */
  function GuestButton({ t, style }: { t: AppTheme; style: ReactTypes.CSSProperties }) {
    const [old, setOld] = useState('');
    useEffect(() => {
      if (!old) return;
      const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOld(''); };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }, [old]);
    const go = (fresh: boolean) => { sound('tap'); if (fresh) clear(); enter(); };
    return <>
      <button type="button" onClick={() => { const found = left(nameOf); if (found) { sound('tap'); setOld(found); } else enter(); }} style={style}>Continue as guest</button>
      {old && (
        <div onClick={() => setOld('')} style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'grid', placeItems: 'center', padding: 20, background: `color-mix(in srgb, ${t.bg} 82%, transparent)` }}>
          <div role="dialog" aria-modal="true" aria-labelledby="wf-guest-old" onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 340, boxSizing: 'border-box', padding: 20, borderRadius: 20, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, textAlign: 'center', boxShadow: '0 18px 44px rgba(0,0,0,.4)' }}>
            <h2 id="wf-guest-old" style={{ margin: '0 0 6px', fontFamily: headingFont, fontSize: 21, lineHeight: '26px', fontWeight: 800 }}>Start with an empty map?</h2>
            <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.45, color: t.muted, textWrap: 'balance' }}>This device still has a guest map from before. {old} Starting empty deletes it for good.</p>
            <button autoFocus type="button" onClick={() => go(true)} style={{ ...wide, border: 0, background: t.accent, color: t.accentInk }}>Start empty</button>
            <button type="button" onClick={() => go(false)} style={{ ...wide, marginTop: 8, border: `1px solid ${t.line}`, background: 'none', color: t.ink }}>Keep the old map</button>
          </div>
        </div>
      )}
    </>;
  }

  /** In Settings, for the guest only. */
  function EmptyMap({ t, style }: { t: AppTheme & { danger: string }; style: ReactTypes.CSSProperties }) {
    const [sure, setSure] = useState(false);
    useEffect(() => {
      if (!sure) return;
      const timer = setTimeout(() => setSure(false), 4000);
      return () => clearTimeout(timer);
    }, [sure]);
    return sure
      ? <button type="button" onClick={() => { sound('tap'); clear(); enter(); }} style={{ ...style, background: t.danger, color: t.dark ? '#1A0505' : '#FFFFFF', border: 0, fontWeight: 700 }}>Tap again to delete this guest map</button>
      : <button type="button" onClick={() => setSure(true)} style={style}>Start with an empty map</button>;
  }
  return { GuestButton, EmptyMap };
}
