/** How to put Safarpolis on the home screen. It opens by itself once, and again from the account menu. */
import type * as ReactTypes from 'react';
import type { AppTheme } from './palettes';

type Phone = 'iphone' | 'android';
type Who = 'out' | 'guest' | 'member';
type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
interface Deps { React: typeof ReactTypes; headingFont: string; sound(name: string): void }

// Its own mark, so people who closed the old home screen page (wf-install-hint) get this one once too.
const SEEN = 'wf-guide-seen', OPEN = 'wf-guide', CHANGED = 'wf-install';
const ICON = {
  share: ['M12 2v13', 'm16 6-4-4-4 4', 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8'], box: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M8 12h8', 'M12 8v8'],
  plus: ['M5 12h14', 'M12 5v14'], menu: ['M12 5h.01', 'M12 12h.01', 'M12 19h.01'], close: ['M18 6 6 18', 'm6 6 12 12'],
};
const LAST = 'Then open Safarpolis from its new icon.';
const STEPS: Record<Phone, [keyof typeof ICON, string, string][]> = {
  iphone: [['share', 'Tap Share', 'Not there? Tap ••• first.'], ['box', 'Tap Add to Home Screen', 'Scroll down the list to find it.'], ['plus', 'Tap Add', LAST]],
  android: [['menu', 'Tap the menu', 'The three dots at the top of Chrome.'], ['box', 'Tap Add to Home screen', 'It may say Install app.'], ['plus', 'Tap Install or Add', LAST]],
};

const android = () => /Android/i.test(navigator.userAgent);
/** A phone or tablet that does not have the app on its home screen yet. */
const canAdd = () => !installed && !window.matchMedia('(display-mode: standalone)').matches && (navigator as Navigator & { standalone?: boolean }).standalone !== true
  && !(window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 1024);
const seen = () => { try { return localStorage.getItem(SEEN) === '1'; } catch { return false; } };

// The browser can offer this before the first screen is there.
let offer: InstallPrompt | null = null, installed = false;
const tell = () => window.dispatchEvent(new Event(CHANGED));
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as InstallPrompt; tell(); });
window.addEventListener('appinstalled', () => { installed = true; offer = null; tell(); });

/** What is worth knowing about your map before you move to the new icon. An iPhone keeps it apart from Safari. */
function tipFor(who: Who, iphone: boolean) {
  if (who === 'member') return iphone ? 'Your map is saved to your account. Log in once more from the new icon to see it there.' : '';
  if (who === 'guest' && iphone) return 'A guest map stays in this browser. Make an account from the new icon to keep a map on every phone.';
  return `Make an account to keep your map. It stays with you on every phone.${iphone ? ' Do it from the new icon, so you only log in once.' : ''}`;
}

export function makeGuide({ React, headingFont, sound }: Deps) {
  const { useEffect, useState } = React;
  const Icon = ({ name, size = 20 }: { name: keyof typeof ICON; size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'menu' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>{ICON[name].map((d) => <path key={d} d={d} />)}</svg>
  );

  /** `wait` holds back the guide that opens by itself: while the account loads, and during the welcome pages. */
  function Guide({ t, who, wait }: { t: AppTheme; who: Who; wait: boolean }) {
    const [asked, setAsked] = useState(false);
    const [, redraw] = useState(0);
    const [phone, setPhone] = useState<Phone>(() => (android() ? 'android' : 'iphone'));
    const open = canAdd() && (asked || (!wait && !seen()));
    const close = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* private mode */ } setAsked(false); redraw((n) => n + 1); };
    useEffect(() => {
      const show = () => setAsked(true), change = () => redraw((n) => n + 1);
      window.addEventListener(OPEN, show); window.addEventListener(CHANGED, change);
      return () => { window.removeEventListener(OPEN, show); window.removeEventListener(CHANGED, change); };
    }, []);
    useEffect(() => {
      if (!open) return;
      const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }, [open]);
    if (!open) return null;

    const add = async () => {
      const prompt = offer;
      if (!prompt) return;
      offer = null; // a browser lets each offer be used once
      redraw((n) => n + 1);
      await prompt.prompt();
      if ((await prompt.userChoice)?.outcome === 'accepted') close();
    };
    const tip = tipFor(who, !android());
    const main: ReactTypes.CSSProperties = { width: '100%', minHeight: 48, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 16, fontWeight: 700, cursor: 'pointer' };
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'grid', placeItems: 'center', padding: 'calc(16px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom))', background: `color-mix(in srgb, ${t.bg} 94%, black)`, color: t.ink }}>
        <style>{'@keyframes wfDrop{0%{opacity:0;transform:translateY(-40%) scale(1.5)}70%{opacity:1;transform:scale(.94)}100%{transform:none}}@media (prefers-reduced-motion:reduce){.wf-drop{animation:none!important}}'}</style>
        <div role="dialog" aria-modal="true" aria-label="Use it like an app" className="wf-scroll wf-guide" style={{ width: '100%', maxWidth: 384, maxHeight: '100%', boxSizing: 'border-box', overflowY: 'auto', padding: 16, borderRadius: 20, border: `1px solid ${t.line}`, background: t.surface, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '-4px 0 -6px' }}>
            <h2 style={{ margin: 0, fontFamily: headingFont, fontSize: 20, fontWeight: 800, color: t.visited }}>Use it like an app</h2>
            <button type="button" aria-label="Close" onClick={close} style={{ width: 44, height: 44, marginRight: -8, border: 0, background: 'none', color: t.muted, display: 'grid', placeItems: 'center', cursor: 'pointer' }}><Icon name="close" /></button>
          </div>
          <div aria-hidden="true" style={{ flexShrink: 0, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px 6px', padding: '10px 14px 8px', overflow: 'hidden', borderRadius: 16, background: 'radial-gradient(ellipse at 20% 0%, #2c5fa8, transparent 60%), radial-gradient(ellipse at 90% 100%, #1f7a6c, transparent 62%), #101a3a' }}>
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className={i === 5 ? 'wf-drop' : undefined} style={{ display: 'grid', justifyItems: 'center', gap: 4, ...(i === 5 && { animation: 'wfDrop .45s ease-out .15s both' }) }}>
                {i === 5 ? <img src="./icon-192.png?v=globe" alt="" style={{ width: 40, height: 40, borderRadius: 9, boxShadow: '0 0 15px rgba(120,170,255,.65)' }} /> : <i style={{ width: 40, height: 40, borderRadius: 9, background: 'rgba(255,255,255,.14)' }} />}
                {i === 5 ? <b style={{ fontSize: 10, lineHeight: '13px', fontWeight: 600, color: '#fff' }}>Safarpolis</b> : <em style={{ width: 27, height: 5, margin: '4px 0', borderRadius: 9, background: 'rgba(255,255,255,.14)' }} />}
              </span>
            ))}
          </div>
          {offer ? <button type="button" className="wf-glow" onClick={() => void add()} style={main}>Add to Home Screen now</button> : <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {(['iphone', 'android'] as const).map((id) => (
                <button key={id} type="button" aria-pressed={phone === id} onClick={() => { sound('tap'); setPhone(id); }} style={{ minHeight: 44, borderRadius: 14, border: `1.5px solid ${phone === id ? t.visited : t.line}`, background: phone === id ? t.bg : 'transparent', color: phone === id ? t.visited : t.muted, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>{id === 'iphone' ? 'iPhone' : 'Android'}</button>
              ))}
            </div>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {STEPS[phone].map(([icon, title, more], i) => (
                <li key={title} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ position: 'relative', flexShrink: 0, width: 44, height: 44, boxSizing: 'border-box', display: 'grid', placeItems: 'center', borderRadius: 14, border: `1px solid ${t.line}`, background: t.bg, color: t.visited }}>
                    <Icon name={icon} />
                    <span style={{ position: 'absolute', left: -6, top: -6, width: 20, height: 20, borderRadius: '50%', display: 'grid', placeItems: 'center', background: t.accent, color: t.accentInk, fontSize: 11, lineHeight: 1, fontWeight: 800 }}>{i + 1}</span>
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>{title}</span>
                    <span style={{ display: 'block', fontSize: 12, color: t.muted }}>{more}</span>
                  </span>
                </li>
              ))}
            </ol>
          </>}
          {tip && <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 14, border: `1px solid ${t.visited}`, background: t.bg }}>
            <svg width="38" height="52" viewBox="0 0 38 52" aria-hidden="true" style={{ flexShrink: 0, transform: 'rotate(-5deg)' }}>
              <rect x="1" y="1" width="36" height="50" rx="5" fill={t.accent} /><path d="M5 1v50" stroke={t.accentInk} strokeOpacity=".28" strokeWidth="1.5" />
              <g fill="none" stroke={t.accentInk} strokeWidth="1.7" strokeLinecap="round"><circle cx="21" cy="22" r="9" /><path d="M12 22h18M21 13c4.500 4.500 4.500 13.500 0 18M21 13c-4.500 4.500-4.500 13.500 0 18M14 40h14M17 44.500h8" /></g>
            </svg>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45 }}><b style={{ color: t.visited }}>Tip: </b>{tip}</p>
          </div>}
          <button type="button" className={offer ? undefined : 'wf-glow'} onClick={() => { sound('tap'); close(); }} style={offer ? { ...main, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink } : main}>Got it</button>
        </div>
      </div>
    );
  }
  return { Guide, canAdd, open: () => window.dispatchEvent(new Event(OPEN)) };
}
