import { useEffect, useState } from 'react';
import { useStore, setState, resetAll, themeOf, THEMES, SERIF, SANS, type Theme } from '../lib/store';
import { Logo, IconGithub } from './Icons';
import { Seg } from './PlacesView';
import { api, errMsg } from '../lib/backend';
import { downloadFile } from '../lib/download';
import { feedback } from '../lib/feedback';
import { Avatar } from './ProfileView';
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

const DEMO = { email: 'demo@wayfarer.app', pw: 'Travel2026!' };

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
      <div style={{ minHeight: 18, fontSize: 12, color: '#FF6B6B' }}>{err}</div>
      {mode === 'login' && <button onClick={() => { setEmail(DEMO.email); setPw(DEMO.pw); }} style={{ border: 0, background: 'none', color: t.muted, fontSize: 12, cursor: 'pointer', textAlign: 'left', padding: 0 }}>Fill in demo account</button>}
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

export function SettingsView({ go }: { go?: (tab: 'profile') => void } = {}) {
  const s = useStore(); const t = themeOf(s.theme);
  const [repo, setRepo] = useState(s.github);
  const [saved, setSaved] = useState(false);
  const [page, setPage] = useState<'main' | 'privacy' | 'terms' | 'blocked' | 'delete'>('main');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [msg, setMsg] = useState('');
  const set = (patch: Partial<typeof s.settings>) => setState(st => ({ ...st, settings: { ...st.settings, ...patch } }));
  const exportData = async () => {
    const { user, ...rest } = s;
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), account: { name: user?.name, handle: user?.handle }, ...rest, games: JSON.parse(localStorage.getItem('wayfarer.games') ?? '[]') }, null, 2)], { type: 'application/json' });
    try { await downloadFile('wayfarer-data.json', blob); setMsg('Export ready'); } catch (e) { setMsg(e instanceof Error ? e.message : 'Export failed'); }
    setTimeout(() => setMsg(''), 2500);
  };
  if (page === 'delete') return <DeleteAccountPage t={t} name={s.user?.name ?? ''} onBack={() => setPage('main')} onExport={() => { void exportData(); }} />;
  if (page === 'blocked') return <BlockedPage t={t} onBack={() => setPage('main')} />;
  if (page !== 'main') return <LegalPage t={t} kind={page} onBack={() => setPage('main')} />;
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px' }}>
      <button onClick={() => go?.('profile')} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, border: `1px solid ${t.line}`, background: t.surface, cursor: 'pointer', textAlign: 'left' }}>
        <Avatar size={42} name={s.user?.name ?? 'Traveler'} avatar={s.profile.avatar} color={s.profile.color} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontWeight: 700, color: t.ink, fontSize: 15 }}>{s.user?.name}</span>
          <span style={{ display: 'block', fontSize: 12, color: t.muted }}>@{s.user?.handle} · View profile</span>
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg>
      </button>
      {confirmOut ? (
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setConfirmOut(false)} style={{ ...ghost(t), flex: 1 }}>Cancel</button>
          <button onClick={() => { feedback('tap'); void api.auth.signOut(); }} style={{ ...ghost(t), flex: 2, background: '#FF6B6B', color: '#1A0505', border: 0, fontWeight: 700 }}>Log out of {s.user?.name?.split(' ')[0] ?? 'Wayfarer'}</button>
        </div>
      ) : (
        <button onClick={() => setConfirmOut(true)} style={{ ...ghost(t), display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: '#FF6B6B', borderColor: '#FF6B6B66' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" /></svg>
          Log out
        </button>
      )}
      <div>
        <div style={{ fontSize: 12, color: t.muted, marginBottom: 8 }}>Color theme</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
          {THEMES.map(th => (
            <button key={th.id} onClick={() => setState(st => ({ ...st, theme: th.id }))} style={{ border: `2px solid ${s.theme === th.id ? t.ink : t.line}`, borderRadius: 12, background: th.bg, padding: 8, cursor: 'pointer' }}>
              <div style={{ display: 'flex', gap: 3, justifyContent: 'center' }}>{[th.ink, th.visited, th.wish].map(c => <span key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c }} />)}</div>
              <div style={{ fontSize: 12, marginTop: 6, color: th.ink, fontWeight: 600 }}>{th.name}</div>
            </button>
          ))}
        </div>
      </div>
      <div style={{ borderTop: `1px solid ${t.line}`, paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Row t={t} label="Distance units">
          <div style={{ display: 'flex', background: t.line, borderRadius: 10, padding: 2 }}>
            {(['km', 'mi'] as const).map(u => <button key={u} onClick={() => set({ units: u })} aria-pressed={s.settings.units === u} style={{ border: 0, borderRadius: 8, padding: '5px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer', background: s.settings.units === u ? t.surface : 'transparent', color: t.ink }}>{u}</button>)}
          </div>
        </Row>
        <Row t={t} label="Sound effects"><Toggle t={t} on={s.settings.sound} onChange={v => { set({ sound: v }); if (v) setTimeout(() => feedback('tap'), 0); }} label="Sound effects" /></Row>
        <Row t={t} label="Vibration"><Toggle t={t} on={s.settings.haptics} onChange={v => { set({ haptics: v }); if (v) setTimeout(() => feedback('tap'), 0); }} label="Vibration" /></Row>
        <Row t={t} label="Blocked users">
          <button onClick={() => setPage('blocked')} style={{ border: 0, background: 'none', color: t.visited, fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: 0 }}>Manage</button>
        </Row>
      </div>
      <div style={{ borderTop: `1px solid ${t.line}`, paddingTop: 10 }}>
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
      <div style={{ borderTop: `1px solid ${t.line}`, paddingTop: 10, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button onClick={() => { void exportData(); }} style={ghost(t)}>Export my data</button>
        {confirmReset
          ? <button onClick={() => { resetAll(); setConfirmReset(false); setMsg('Data reset to the sample set'); setTimeout(() => setMsg(''), 2500); }} style={{ ...ghost(t), background: '#FF6B6B', color: '#1A0505', border: 0, fontWeight: 700 }}>Tap again to reset</button>
          : <button onClick={() => { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 4000); }} style={ghost(t)}>Reset data</button>}
        <button onClick={() => setPage('privacy')} style={ghost(t)}>Privacy policy</button>
        <button onClick={() => setPage('terms')} style={ghost(t)}>Terms of use</button>
        <button onClick={() => setPage('delete')} style={{ ...ghost(t), gridColumn: '1 / -1', color: '#FF6B6B', borderColor: '#FF6B6B55' }}>Delete account</button>
      </div>
      <div style={{ minHeight: 16, fontSize: 12, color: t.visited, textAlign: 'center' }}>{msg}</div>
      <div style={{ marginTop: 'auto', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
        <img src={appIconDataUrl(64, true)} alt="" width={28} height={28} />
        <span style={{ fontSize: 11, color: t.muted, flex: 1 }}>Wayfarer 1.0 · {api.name}<br />Map data: Highcharts Maps; {PALESTINE_SOURCE}<br />
          <button onClick={() => { void (async () => { try { await downloadFile('wayfarer-icon-1024.png', await exportIconPng(1024)); setMsg('App store icon downloaded'); } catch (e) { setMsg(e instanceof Error ? e.message : 'Download failed'); } setTimeout(() => setMsg(''), 2500); })(); }} style={{ border: 0, background: 'none', padding: 0, color: t.muted, textDecoration: 'underline', cursor: 'pointer', fontSize: 11 }}>Download app icon (1024 px)</button>
        </span>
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

const LEGAL = {
  privacy: {
    title: 'Privacy policy',
    body: [
      ['What we store', 'Your account name and email, the countries, trips, landmarks and badges you log, your friends list, game results and your settings.'],
      ['Where it lives', 'In this version everything is saved on your device only. When online accounts launch, this data will be stored on our servers so it syncs across your devices and with friends.'],
      ['What we never do', 'We do not sell your data or show you ads based on it. We do not track your location; you choose what to log.'],
      ['Your control', 'Export everything from Settings at any time, reset it, or delete your account. Deleting your account permanently removes your profile, trips, badges, game history and feed posts.'],
      ['Contact', 'Questions about privacy: privacy@wayfarer.app'],
    ],
  },
  terms: {
    title: 'Terms of use',
    body: [
      ['Using Wayfarer', 'Wayfarer is for personal travel tracking and friendly games. Be respectful to other players.'],
      ['Fair play', 'Do not try to cheat, exploit or tamper with games or scores. We may reset scores or suspend accounts that do.'],
      ['Community feed', 'No harassment, hate speech, spam or sexual content. Report posts or comments that break these rules, and block anyone you don\'t want to hear from. Reported content is hidden and reviewed; we remove content and suspend accounts that break the rules.'],
      ['Your content', 'You own the notes and trips you add. You are responsible for what you share with friends.'],
      ['Accuracy', 'Maps, distances, flags and capitals are provided for fun and may not be exact.'],
      ['Changes', 'We may update these terms; continuing to use the app means you accept the latest version.'],
    ],
  },
} as const;
function DeleteAccountPage({ t, name, onBack, onExport }: { t: Theme; name: string; onBack: () => void; onExport: () => void }) {
  const [typed, setTyped] = useState('');
  const [err, setErr] = useState('');
  const ok = typed.trim().toUpperCase() === 'DELETE';
  const del = async () => {
    try { await api.auth.deleteAccount(); feedback('tap'); } catch (e) { setErr(errMsg(e)); }
  };
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button onClick={onBack} aria-label="Back to settings" style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 800, color: t.ink }}>Delete account</div>
      </div>
      <div style={{ borderRadius: 16, padding: 14, background: t.surface, border: '1px solid #FF6B6B66', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: t.ink }}>This permanently deletes {name ? `${name.split(' ')[0]}'s` : 'your'} account.</div>
        {['Your profile, photo and bio', 'Every country, trip, note and landmark you logged', 'Badges, game history and head-to-head records', 'Your Feed posts, comments and likes', 'Friends, blocks and settings'].map(x => (
          <div key={x} style={{ display: 'flex', gap: 8, fontSize: 13, color: t.muted }}><span style={{ color: '#FF6B6B' }}>×</span>{x}</div>
        ))}
        <div style={{ fontSize: 13, color: t.ink, marginTop: 4 }}>This can't be undone.</div>
      </div>
      <button onClick={onExport} style={ghost(t)}>Export my data first</button>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted }}>Type DELETE to confirm
        <input value={typed} onChange={e => { setTyped(e.target.value); setErr(''); }} autoCapitalize="characters" autoComplete="off" style={{ height: 42, borderRadius: 10, border: `1px solid ${ok ? '#FF6B6B' : t.line}`, background: t.surface, color: t.ink, padding: '0 12px', fontSize: 15, letterSpacing: '0.08em' }} />
      </label>
      {err && <div style={{ fontSize: 12, color: '#FF6B6B' }}>{err}</div>}
      <div style={{ marginTop: 'auto', display: 'flex', gap: 8 }}>
        <button onClick={onBack} style={{ ...ghost(t), flex: 1, height: 46 }}>Cancel</button>
        <button onClick={() => { void del(); }} disabled={!ok} style={{ flex: 2, height: 46, borderRadius: 14, border: 0, background: '#FF6B6B', color: '#1A0505', fontWeight: 800, fontSize: 15, cursor: ok ? 'pointer' : 'not-allowed', opacity: ok ? 1 : 0.4 }}>Delete my account</button>
      </div>
    </div>
  );
}

function BlockedPage({ t, onBack }: { t: Theme; onBack: () => void }) {
  const [list, setList] = useState<{ handle: string; first: string }[] | null>(null);
  const [undo, setUndo] = useState<{ handle: string; first: string } | null>(null);
  const load = async () => setList(await api.feed.blocked());
  useEffect(() => { void load(); }, []);
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button onClick={onBack} aria-label="Back to settings" style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 800, color: t.ink }}>Blocked users</div>
      </div>
      <div style={{ fontSize: 13, color: t.muted, lineHeight: 1.4 }}>You won't see posts or comments from people you block. They aren't told.</div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {list == null && <div style={{ fontSize: 14, color: t.muted }}>Loading…</div>}
        {list?.length === 0 && <div style={{ fontSize: 14, color: t.muted }}>You haven't blocked anyone.</div>}
        {list?.slice(0, 8).map((b, i) => (
          <div key={b.handle} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: i ? `1px solid ${t.line}` : 'none' }}>
            <span style={{ width: 34, height: 34, borderRadius: '50%', background: t.line, color: t.ink, display: 'grid', placeItems: 'center', fontWeight: 800 }}>{b.first[0]?.toUpperCase()}</span>
            <span style={{ flex: 1, fontSize: 15, color: t.ink, fontWeight: 600 }}>{b.first}</span>
            <button onClick={() => { void api.feed.unblock(b.handle).then(load); setUndo(b); feedback('tap'); }} style={{ height: 32, padding: '0 14px', borderRadius: 10, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontWeight: 600, cursor: 'pointer' }}>Unblock</button>
          </div>
        ))}
        {(list?.length ?? 0) > 8 && <div style={{ fontSize: 12, color: t.muted }}>+{(list?.length ?? 0) - 8} more</div>}
      </div>
      <div style={{ minHeight: 20, fontSize: 13, color: t.ink, textAlign: 'center' }}>
        {undo && <>Unblocked {undo.first}.{' '}<button onClick={() => { void api.feed.block(undo.handle, undo.first).then(load); setUndo(null); }} style={{ border: 0, background: 'none', color: t.visited, fontWeight: 700, cursor: 'pointer', padding: 0 }}>Undo</button></>}
      </div>
    </div>
  );
}

function LegalPage({ t, kind, onBack }: { t: Theme; kind: 'privacy' | 'terms'; onBack: () => void }) {
  const doc = LEGAL[kind];
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button onClick={onBack} aria-label="Back to settings" style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 800, color: t.ink }}>{doc.title}</div>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {doc.body.map(([h, p]) => (
          <div key={h}>
            <div style={{ fontSize: 14, fontWeight: 700, color: t.ink }}>{h}</div>
            <div style={{ fontSize: 13, color: t.muted, lineHeight: 1.45 }}>{p}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11, color: t.muted }}>Draft for review before publishing. Last updated December 2026.</div>
    </div>
  );
}
