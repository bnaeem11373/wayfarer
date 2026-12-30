import { lazy, Suspense, useEffect, useState } from 'react';
import { useStore, themeOf, SERIF, SANS } from '../lib/store';
import { Splash, Auth, SettingsView } from './Screens';
import { MapView } from './MapView';
import { MeView } from './MeView';
import { QuickAdd } from './QuickAdd';
import { ShareCard } from './ShareCard';
import { Onboarding } from './Onboarding';
import { Celebrations } from './Celebrations';
import { Avatar } from './ProfileView';
import { SafeScreen } from './SafeScreen';
import { NewCountryCelebration } from './NewCountry';
import { feedback } from '../lib/feedback';
import { api } from '../lib/backend';
import { ProfileMenu } from './ProfileMenu';
import { IconGlobe, IconList, IconUsers, IconTrophy, IconGear } from './Icons';

// Screens that aren't needed at startup load the first time you open them
const PlacesView = lazy(() => import('./PlacesView').then(m => ({ default: m.PlacesView })));
const AchievementsView = lazy(() => import('./AchievementsView').then(m => ({ default: m.AchievementsView })));
const StatsView = lazy(() => import('./StatsView').then(m => ({ default: m.StatsView })));
const SocialView = lazy(() => import('./SocialView').then(m => ({ default: m.SocialView })));
const PassportView = lazy(() => import('./passport/PassportView').then(m => ({ default: m.PassportView })));

const IconHome = (p: { s?: number }) => (
  <svg width={p.s ?? 22} height={p.s ?? 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4.2 4.2-6.5 8-6.5s7 2.3 8 6.5" /></svg>
);
const IconFeed = (p: { s?: number }) => (
  <svg width={p.s ?? 22} height={p.s ?? 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12.5h5" /></svg>
);
const IconChart = (p: { s?: number }) => (
  <svg width={p.s ?? 22} height={p.s ?? 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
);

type Tab = 'map' | 'places' | 'social' | 'me' | 'awards' | 'settings' | 'stats' | 'passport';
const TABS: { id: Tab; label: string; title: string; Icon: (p: { s?: number }) => React.ReactElement }[] = [
  { id: 'map', label: 'Map', title: 'Your world', Icon: IconGlobe },
  { id: 'places', label: 'Places', title: 'Places', Icon: IconList },
  { id: 'social', label: 'Social', title: 'Social', Icon: IconUsers },
  { id: 'me', label: 'Me', title: 'Me', Icon: IconHome },
  { id: 'awards', label: 'Awards', title: 'Achievements', Icon: IconTrophy },
  { id: 'settings', label: 'Settings', title: 'Settings', Icon: IconGear },
  { id: 'stats', label: 'Stats', title: 'My travels', Icon: IconChart },
  { id: 'passport', label: 'Passport', title: 'My passport', Icon: IconGear },
];
/** 4 main tabs; the + button sits in the middle of the bar. Awards, Stats, Passport open from Me. */
const NAV: Tab[] = ['map', 'places', 'social', 'me'];
/** Sub-screens show the main tab they belong to as highlighted. */
const PARENT: Partial<Record<Tab, Tab>> = { awards: 'me', stats: 'me', passport: 'me', settings: 'me' };

export function Shell() {
  const s = useStore(); const t = themeOf(s.theme);
  const [splash, setSplash] = useState(true);
  const [tab, setTabRaw] = useState<Tab>('map');
  const [hist, setHist] = useState<Tab[]>([]);
  const [adding, setAdding] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [editMe, setEditMe] = useState(false);
  const [meKey, setMeKey] = useState(0);
  const setTab = (n: Tab) => { if (n === tab) return; feedback('tap'); setHist(h => [...h, tab]); setTabRaw(n); };
  const back = () => { setHist(h => { const p = h[h.length - 1] ?? 'map'; setTabRaw(p); return h.slice(0, -1); }); };
  const canBack = !NAV.includes(tab);
  const [vw, setVw] = useState(window.innerWidth);
  const [vh, setVh] = useState(window.innerHeight);
  useEffect(() => { const f = () => { setVw(window.innerWidth); setVh(window.innerHeight); }; window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  // iPhone Pro Max class screen: 440 x 956 pt. Show a device frame on wide screens.
  const mock = vw > 600;
  const scale = mock ? Math.min(1, (vh - 40) / 980, (vw - 40) / 464) : 1;
  const frame: React.CSSProperties = mock ? {
    width: 440, height: 956, borderRadius: 62, overflow: 'hidden', position: 'relative',
    display: 'flex', flexDirection: 'column', background: t.bg, color: t.ink, fontFamily: SANS,
    paddingTop: 54, paddingBottom: 20, boxSizing: 'border-box',
  } : {
    height: '100dvh', width: '100%', overflow: 'hidden',
    display: 'flex', flexDirection: 'column', background: t.bg, color: t.ink, fontFamily: SANS,
    paddingTop: 'env(safe-area-inset-top)', boxSizing: 'border-box',
  };
  const outer: React.CSSProperties = mock
    ? { position: 'fixed', inset: 0, overflow: 'hidden', background: '#D9DCE3', display: 'flex', alignItems: 'center', justifyContent: 'center' }
    : { height: '100dvh', overflow: 'hidden', background: t.bg };
  const fx = (
    <style>{`
      @keyframes wfPulse{0%,100%{opacity:.55;transform:translate(-50%,-50%) scale(.96)}50%{opacity:1;transform:translate(-50%,-50%) scale(1.03)}}
      @keyframes wfShine{to{background-position:200% center}}
      @keyframes wfIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
      .wf-halo{animation:wfPulse 4s ease-in-out infinite}
      .wf-title{background:linear-gradient(90deg,${t.ink},${t.visited},${t.wish},${t.ink});background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:wfShine 6s linear infinite}
      .wf-screen{animation:wfIn .35s ease-out both}
      *{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
      h1,h2,h3{letter-spacing:-0.02em}
      button,input,select,textarea{font-family:inherit}
      button{transition:transform .12s ease, box-shadow .2s ease}
      button:active{transform:scale(.96)}
      .wf-glow{box-shadow:0 0 18px ${t.accent}88}
      .wf-glass{background:${t.surface}E6;border:1px solid ${t.line};backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 8px 24px rgba(0,0,0,.18), inset 0 1px 0 ${t.ink}10}
      .wf-scroll{scrollbar-width:thin;scrollbar-color:${t.line} transparent}
      .wf-scroll::-webkit-scrollbar{width:4px}
      .wf-scroll::-webkit-scrollbar-thumb{background:${t.line};border-radius:2px}
      .wf-scroll::-webkit-scrollbar-track{background:transparent}
    `}</style>
  );
  const Device = (children: React.ReactNode) => mock ? (
    <div style={outer}>{fx}
      <div style={{ width: 464 * scale, height: 980 * scale, position: 'relative', flexShrink: 0 }}>
      <div style={{ position: 'absolute', top: 0, left: 0, width: 440, height: 956, transform: `scale(${scale})`, transformOrigin: 'top left', padding: 12, borderRadius: 74, background: '#2B2B30', boxShadow: '0 30px 60px rgba(0,0,0,.35), inset 0 0 0 2px #55555C' }}>
        <div style={frame}>
          <div style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', width: 126, height: 37, borderRadius: 20, background: '#000', zIndex: 10 }} />
          <div style={{ position: 'absolute', top: 18, left: 36, fontSize: 16, fontWeight: 600, color: t.ink, zIndex: 10 }}>9:41</div>
          <div style={{ position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)', width: 140, height: 5, borderRadius: 3, background: t.ink, opacity: 0.6, zIndex: 10 }} />
          {children}
        </div>
      </div>
      </div>
    </div>
  ) : <div style={outer}>{fx}<div style={frame}>{children}</div></div>;
  // After logging out, the next login starts fresh on the map
  if (!s.user && (tab !== 'map' || hist.length)) { setTabRaw('map'); setHist([]); }
  if (splash) return Device(<Splash onDone={() => setSplash(false)} />);
  if (!s.user) return Device(<Auth />);
  const cur = TABS.find(x => x.id === tab)!;
  return Device(
      <>
        {!s.onboarded && <Onboarding t={t} />}
        <Celebrations />
        <NewCountryCelebration onOpenPassport={() => setTab('passport')} />
        {adding && <QuickAdd onClose={() => setAdding(false)} />}
        {sharing && <ShareCard onClose={() => setSharing(false)} />}
        <header style={{ padding: '14px 16px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            {canBack && (
              <button onClick={back} aria-label="Back" style={{ width: 36, height: 36, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
              </button>
            )}
          <h1 className="wf-title" style={{ margin: 0, fontFamily: SERIF, fontSize: 28, fontWeight: 800 }}>{cur.title}</h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ProfileMenu t={t} name={s.user.name} avatar={s.profile.avatar} color={s.profile.color}
              onSettings={() => setTab('settings')}
              onEdit={() => { setEditMe(true); setMeKey(k => k + 1); if (tab !== 'me') setTab('me'); }}
              onLogout={() => { void api.auth.signOut(); }} />
          </div>
        </header>
        <main key={tab === 'me' ? `me-${meKey}` : tab} className="wf-screen" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative' }}>
          <SafeScreen name={cur.title} colors={t}>
            <Suspense fallback={<div style={{ flex: 1, display: 'grid', placeItems: 'center', color: t.muted, fontSize: 14 }}>Loading…</div>}>
              {tab === 'map' && <MapView />}
              {tab === 'places' && <PlacesView />}
              {tab === 'social' && <SocialView />}
              {tab === 'me' && <MeView go={setTab} startEditing={editMe} onEditDone={() => setEditMe(false)} onShare={() => setSharing(true)} />}
              {tab === 'awards' && <AchievementsView />}
              {tab === 'settings' && <SettingsView go={() => setTab('me')} />}
              {tab === 'stats' && <StatsView />}
              {tab === 'passport' && <PassportView />}
            </Suspense>
          </SafeScreen>
        </main>
        <nav style={{ position: 'relative', display: 'flex', alignItems: 'stretch', borderTop: `1px solid ${t.line}`, background: t.surface, paddingBottom: 'env(safe-area-inset-bottom)' }}>
          {TABS.filter(x => NAV.includes(x.id)).flatMap(({ id, label, Icon }, i) => {
            const on = tab === id || PARENT[tab] === id;
            const btn = (
              <button key={id} onClick={() => setTab(id)} aria-current={on} style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent', padding: '9px 0 10px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, cursor: 'pointer', color: on ? t.ink : t.muted, fontSize: 11, fontWeight: on ? 700 : 500 }}>
                <Icon s={23} />{label}
                <span style={{ width: 22, height: 3, borderRadius: 2, background: on ? t.visited : 'transparent', boxShadow: on ? `0 0 10px ${t.visited}` : 'none' }} />
              </button>
            );
            // Leave a gap in the middle for the + button
            return i === 1 ? [btn, <span key="gap" style={{ width: 76, flexShrink: 0 }} />] : [btn];
          })}
          <button onClick={() => { setAdding(true); feedback('tap'); }} aria-label="Add a place" className="wf-glow"
            style={{ position: 'absolute', left: '50%', top: -22, transform: 'translateX(-50%)', width: 62, height: 62, borderRadius: '50%', border: `4px solid ${t.bg}`, background: t.accent, color: t.accentInk, cursor: 'pointer', display: 'grid', placeItems: 'center', boxShadow: `0 8px 24px ${t.accent}99` }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
          </button>
        </nav>
      </>
    );
}
