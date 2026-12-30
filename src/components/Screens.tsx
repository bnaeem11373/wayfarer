import { useEffect, useState } from 'react';
import { useStore, setState, resetAll, themeOf, THEMES, SERIF, SANS, type Theme } from '../lib/store';
import { Logo, IconGithub } from './Icons';
import { Seg } from './PlacesView';
import { api, errMsg } from '../lib/backend';
import { downloadFile } from '../lib/download';
import { feedback } from '../lib/feedback';
import { Avatar } from './ProfileView';
import { BlockedPage, DeleteAccountPage, LegalPage } from './SettingsPages';
import { appIconDataUrl, exportIconPng, installAppIcon, ICON_BG } from '../lib/appIcon';
import { PALESTINE_SOURCE } from '../lib/palestine';

export function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => { installAppIcon(); const id = setTimeout(onDone, 1400); return () => clearTimeout(id); }, [onDone]);
  return (
    <div onClick={onDone} style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: ICON_BG, gap: 22, cursor: 'pointer', position: 'relative' }}>
      <style>{`
        .wf-logo{animation:wfPop .9s cubic-bezier(.2,.9,.3,1.3) both}
        .wf-meridian{transform-origin:50px 50px;animation:wfSpin 2.4s ease-in-out infinite}
        .wf-path{stroke-dasharray:120;stroke-dashoffset:120;animation:wfDraw 1.2s .5s ease-out forwards}
        .wf-pin{opacity:0;transform-origin:76px 34px;animation:wfPin .4s 1.6s ease-out forwards}
        .wf-word{opacity:0;animation:wfUp .6s 1.1s ease-out forwards}
        @keyframes wfPop{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}
        @keyframes wfSpin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(-1)}}
        @keyframes wfDraw{to{stroke-dashoffset:0}}
        @keyframes wfPin{from{opacity:0;transform:scale(0)}to{opacity:1;transform:scale(1)}}
        @keyframes wfUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
      `}</style>
      <div className="wf-logo" style={{ width: 132, height: 132, borderRadius: 30, overflow: 'hidden', boxShadow: '0 0 60px #7C5CFF66, 0 20px 40px rgba(0,0,0,.45)' }}>
        <img src={appIconDataUrl(264, false)} alt="Wayfarer" width={132} height={132} style={{ display: 'block' }} />
      </div>
      <div className="wf-word" style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: SERIF, fontSize: 36, color: '#F2F5FF', fontWeight: 800, letterSpacing: '-0.02em' }}>Wayfarer</div>
        <div style={{ fontSize: 14, color: '#A9B3D6', marginTop: 4 }}>Every place you've been. Every place you'll go.</div>
      </div>
      <div className="wf-word" style={{ position: 'absolute', bottom: 40, width: 120, height: 4, borderRadius: 2, background: '#26305A', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: '100%', background: 'linear-gradient(90deg,#22E3B5,#7C5CFF)', transformOrigin: 'left', animation: 'wfLoad 1.3s ease-out forwards' }} />
      </div>
      <style>{`@keyframes wfLoad{from{transform:scaleX(0)}to{transform:scaleX(1)}}`}</style>
    </div>
  );
}
void Logo;

export function Auth() {
  const s = useStore(); const t = themeOf(s.theme);
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return; setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const submit = () => run(() => (mode === 'signup' ? api.auth.signUp(name, email, pw) : api.auth.signIn(email, pw)));
  const field = (label: string, v: string, set: (x: string) => void, type = 'text') => (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted }}>{label}
      <input type={type} value={v} onChange={e => { set(e.target.value); setErr(''); }} onKeyDown={e => e.key === 'Enter' && submit()} style={{ height: 42, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 12px', fontSize: 15 }} />
    </label>
  );
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 24px', gap: 14, background: t.bg, fontFamily: SANS }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><img src={appIconDataUrl(88, true)} alt="" width={44} height={44} /><span style={{ fontFamily: SERIF, fontSize: 26, color: t.ink, fontWeight: 800 }}>Wayfarer</span></div>
      <div style={{ fontFamily: SERIF, fontSize: 22, color: t.ink }}>{mode === 'signup' ? 'Start your travel atlas' : 'Welcome back'}</div>
      <Seg t={t} value={mode} onChange={v => { setMode(v); setErr(''); }} items={[['signup', 'Sign up'], ['login', 'Log in']]} />
      {mode === 'signup' && field('Name', name, setName)}
      {field('Email', email, setEmail, 'email')}
      {field('Password', pw, setPw, 'password')}
      <div style={{ minHeight: 18, fontSize: 12, color: t.danger }}>{err}</div>
      <button className="wf-glow" disabled={busy} onClick={submit} style={{ height: 46, opacity: busy ? 0.6 : 1, borderRadius: 12, border: 0, background: t.accent, color: t.accentInk, fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>{mode === 'signup' ? 'Create account' : 'Log in'}</button>
      <div style={{ display: 'flex', gap: 8 }}>
        {['Apple', 'Google'].map(p => (
          <button key={p} onClick={() => run(() => api.auth.signInProvider(p.toLowerCase() as 'apple' | 'google'))} style={{ flex: 1, height: 42, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Continue with {p}</button>
        ))}
      </div>
      <button onClick={() => run(() => api.auth.signInGuest())} style={{ height: 40, border: 0, background: 'transparent', color: t.visited, fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>Continue as guest</button>
    </div>
  );
}

export function SettingsView({ go }: { go?: () => void } = {}) {
  const s = useStore(); const t = themeOf(s.theme);
  const [repo, setRepo] = useState(s.github);
  const [saved, setSaved] = useState(false);
  type SPage = 'main' | 'look' | 'sound' | 'data' | 'about' | 'privacy' | 'terms' | 'blocked' | 'delete';
  const [page, setPage] = useState<SPage>('main');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [msg, setMsg] = useState('');
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 2500); };
  const set = (patch: Partial<typeof s.settings>) => setState(st => ({ ...st, settings: { ...st.settings, ...patch } }));
  const exportData = async () => {
    const { user, ...rest } = s;
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), account: { name: user?.name, handle: user?.handle }, ...rest, games: JSON.parse(localStorage.getItem('wayfarer.games') ?? '[]') }, null, 2)], { type: 'application/json' });
    try { await downloadFile('wayfarer-data.json', blob); flash('Export ready'); } catch (e) { flash(e instanceof Error ? e.message : 'Export failed'); }
  };
  if (page === 'delete') return <DeleteAccountPage t={t} name={s.user?.name ?? ''} onBack={() => setPage('data')} onExport={() => { void exportData(); }} />;
  if (page === 'blocked') return <BlockedPage t={t} onBack={() => setPage('main')} />;
  if (page === 'privacy' || page === 'terms') return <LegalPage t={t} kind={page} onBack={() => setPage('about')} />;

  const Sub = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 14, padding: '0 16px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button onClick={() => setPage('main')} aria-label="Back to settings" style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 800, color: t.ink }}>{title}</div>
      </div>
      {children}
      <div style={{ minHeight: 16, fontSize: 12, color: t.visited, textAlign: 'center' }}>{msg}</div>
    </div>
  );

  if (page === 'look') return (
    <Sub title="Appearance">
      {([['Dark', true], ['Light', false]] as const).map(([label, dark]) => (
        <div key={label}>
          <div style={{ fontSize: 12, color: t.muted, marginBottom: 6 }}>{label}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {THEMES.filter(th => th.dark === dark).map(th => {
              const on = s.theme === th.id;
              return (
                <button key={th.id} onClick={() => { setState(st => ({ ...st, theme: th.id })); feedback('tap'); }} aria-pressed={on}
                  style={{ border: `2px solid ${on ? t.visited : t.line}`, borderRadius: 16, background: th.bg, padding: '12px 6px', cursor: 'pointer', boxShadow: on ? `0 0 16px ${t.visited}66` : 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                  {/* Mini globe preview in the theme's colors */}
                  <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden>
                    <circle cx="22" cy="22" r="20" fill={th.ocean} stroke={th.line} />
                    <path d="M9 16c4-4 9-3 11 0s6 6 10 3 6-1 7 3" fill="none" stroke={th.visited} strokeWidth="5" strokeLinecap="round" />
                    <path d="M12 30c3 1 5 4 4 7" fill="none" stroke={th.wish} strokeWidth="4.5" strokeLinecap="round" />
                    <circle cx="31" cy="30" r="4.5" fill={th.land} />
                  </svg>
                  <span style={{ fontSize: 12, color: th.ink, fontWeight: 700, lineHeight: 1.15, textAlign: 'center' }}>{th.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <Row t={t} label="Distance units">
        <div style={{ display: 'flex', background: t.line, borderRadius: 10, padding: 2 }}>
          {(['km', 'mi'] as const).map(u => <button key={u} onClick={() => set({ units: u })} aria-pressed={s.settings.units === u} style={{ border: 0, borderRadius: 8, padding: '6px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer', background: s.settings.units === u ? t.surface : 'transparent', color: t.ink }}>{u}</button>)}
        </div>
      </Row>
    </Sub>
  );
  if (page === 'sound') return (
    <Sub title="Sound & vibration">
      <Row t={t} label="Sound effects"><Toggle t={t} on={s.settings.sound} onChange={v => { set({ sound: v }); if (v) setTimeout(() => feedback('tap'), 0); }} label="Sound effects" /></Row>
      <Row t={t} label="Vibration"><Toggle t={t} on={s.settings.haptics} onChange={v => { set({ haptics: v }); if (v) setTimeout(() => feedback('tap'), 0); }} label="Vibration" /></Row>
      <div style={{ fontSize: 12, color: t.muted, lineHeight: 1.4 }}>Vibration works on Android now and on iPhone once the app is installed from the App Store.</div>
    </Sub>
  );
  if (page === 'data') return (
    <Sub title="Your data">
      <button onClick={() => { void exportData(); }} style={ghost(t)}>Export my data</button>
      {confirmReset
        ? <button onClick={() => { resetAll(); setConfirmReset(false); flash('Data reset to the sample set'); }} style={{ ...ghost(t), background: t.danger, color: t.dark ? '#1A0505' : '#FFFFFF', border: 0, fontWeight: 700 }}>Tap again to reset</button>
        : <button onClick={() => { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 4000); }} style={ghost(t)}>Reset to sample data</button>}
      <div style={{ borderTop: `1px solid ${t.line}`, paddingTop: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: t.ink, fontWeight: 600, marginBottom: 6, fontSize: 14 }}><IconGithub s={16} /> GitHub repository</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted }}>Repo (owner/name)
            <input value={repo} onChange={e => { setRepo(e.target.value); setSaved(false); }} placeholder="bilalnaeem/wayfarer" style={{ height: 38, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 10px', fontSize: 14 }} />
          </label>
          <button onClick={() => { setState(st => ({ ...st, github: repo.trim() })); setSaved(true); }} style={{ alignSelf: 'flex-end', height: 38, padding: '0 14px', borderRadius: 10, border: 0, background: t.accent, color: t.accentInk, fontWeight: 600, cursor: 'pointer' }}>Link</button>
        </div>
        <div style={{ fontSize: 12, color: t.muted, marginTop: 6, minHeight: 16 }}>
          {saved && repo ? <>Linked. <button onClick={() => window.open(`https://github.com/${repo.trim()}`)} style={{ border: 0, background: 'none', color: t.ink, textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: 12 }}>Open on GitHub</button></> : s.github ? `Linked to ${s.github}` : 'Not linked'}
        </div>
      </div>
      <button onClick={() => setPage('delete')} style={{ ...ghost(t), marginTop: 'auto', color: t.danger, borderColor: `${t.danger}55` }}>Delete account</button>
    </Sub>
  );
  if (page === 'about') return (
    <Sub title="About">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <img src={appIconDataUrl(96, true)} alt="" width={48} height={48} />
        <div><div style={{ fontWeight: 800, color: t.ink, fontSize: 16 }}>Wayfarer 1.0</div><div style={{ fontSize: 12, color: t.muted }}>{api.name}</div></div>
      </div>
      <button onClick={() => setPage('privacy')} style={ghost(t)}>Privacy policy</button>
      <button onClick={() => setPage('terms')} style={ghost(t)}>Terms of use</button>
      <button onClick={() => { void (async () => { try { await downloadFile('wayfarer-icon-1024.png', await exportIconPng(1024)); flash('App store icon downloaded'); } catch (e) { flash(e instanceof Error ? e.message : 'Download failed'); } })(); }} style={ghost(t)}>Download app icon (1024 px)</button>
      <div style={{ fontSize: 11, color: t.muted, marginTop: 'auto' }}>Map data: Highcharts Maps (Natural Earth). {PALESTINE_SOURCE}.</div>
    </Sub>
  );

  // Main list: profile, then grouped sections, Log out at the bottom
  const item = (key: SPage, title: string, sub: string, icon: React.ReactNode) => (
    <button key={key} onClick={() => { setPage(key); feedback('tap'); }} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', border: 0, borderTop: `1px solid ${t.line}`, background: 'transparent', cursor: 'pointer', textAlign: 'left', width: '100%' }}>
      <span style={{ width: 34, height: 34, borderRadius: 10, background: `${t.accent}33`, color: t.ink, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{icon}</svg>
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: t.ink }}>{title}</span>
        <span style={{ display: 'block', fontSize: 12, color: t.muted }}>{sub}</span>
      </span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg>
    </button>
  );
  const theme = THEMES.find(x => x.id === s.theme)?.name ?? '';
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 14, padding: '0 16px 12px' }}>
      <button onClick={() => go?.()} className="wf-glass" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, cursor: 'pointer', textAlign: 'left' }}>
        <Avatar size={46} name={s.user?.name ?? 'Traveler'} avatar={s.profile.avatar} color={s.profile.color} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontWeight: 800, color: t.ink, fontSize: 16 }}>{s.user?.name}</span>
          <span style={{ display: 'block', fontSize: 12, color: t.muted }}>@{s.user?.handle} · Edit on your Me page</span>
        </span>
      </button>
      <div className="wf-glass" style={{ borderRadius: 18, overflow: 'hidden' }}>
        <div style={{ marginTop: -1 }}>
          {item('look', 'Appearance', `${theme} theme · ${s.settings.units}`, <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor" /></>)}
          {item('sound', 'Sound & vibration', `${s.settings.sound ? 'Sound on' : 'Sound off'} · ${s.settings.haptics ? 'Vibration on' : 'Vibration off'}`, <><path d="M5 10v4h3l4 4V6L8 10z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /></>)}
          {item('blocked', 'Privacy & blocking', 'Blocked users', <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>)}
          {item('data', 'Your data', 'Export, reset, GitHub, delete account', <><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" /></>)}
          {item('about', 'About', 'Version, privacy policy, terms', <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>)}
        </div>
      </div>
      <div style={{ marginTop: 'auto' }}>
        {confirmOut ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setConfirmOut(false)} style={{ ...ghost(t), flex: 1 }}>Cancel</button>
            <button onClick={() => { feedback('tap'); void api.auth.signOut(); }} style={{ ...ghost(t), flex: 2, background: t.danger, color: t.dark ? '#1A0505' : '#FFFFFF', border: 0, fontWeight: 700 }}>Log out of {s.user?.name?.split(' ')[0] ?? 'Wayfarer'}</button>
          </div>
        ) : (
          <button onClick={() => setConfirmOut(true)} style={{ ...ghost(t), width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: t.danger, borderColor: `${t.danger}66` }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" /></svg>
            Log out
          </button>
        )}
      </div>
    </div>
  );
}

const ghost = (t: Theme): React.CSSProperties => ({ height: 40, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 13, fontWeight: 600, cursor: 'pointer' });
const Row = ({ t, label, children }: { t: Theme; label: string; children: React.ReactNode }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 34 }}>
    <span style={{ fontSize: 14, color: t.ink }}>{label}</span>{children}
  </div>
);
function Toggle({ t, on, onChange, label }: { t: Theme; on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} style={{ width: 48, height: 28, borderRadius: 14, border: 0, padding: 3, cursor: 'pointer', background: on ? t.visited : t.line, transition: 'background .2s', display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start' }}>
      <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.3)' }} />
    </button>
  );
}


