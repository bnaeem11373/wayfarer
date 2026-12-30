import { useEffect, useState } from 'react';
import { SERIF, type Theme } from '../lib/store';
import { api, errMsg } from '../lib/backend';
import { feedback } from '../lib/feedback';

const ghost = (t: Theme): React.CSSProperties => ({ height: 40, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 13, fontWeight: 600, cursor: 'pointer' });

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
export function DeleteAccountPage({ t, name, onBack, onExport }: { t: Theme; name: string; onBack: () => void; onExport: () => void }) {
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
      <div style={{ borderRadius: 16, padding: 14, background: t.surface, border: `1px solid ${t.danger}66`, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: t.ink }}>This permanently deletes {name ? `${name.split(' ')[0]}'s` : 'your'} account.</div>
        {['Your profile, photo and bio', 'Every country, trip, note and landmark you logged', 'Badges, game history and head-to-head records', 'Your Feed posts, comments and likes', 'Friends, blocks and settings'].map(x => (
          <div key={x} style={{ display: 'flex', gap: 8, fontSize: 13, color: t.muted }}><span style={{ color: t.danger }}>×</span>{x}</div>
        ))}
        <div style={{ fontSize: 13, color: t.ink, marginTop: 4 }}>This can't be undone.</div>
      </div>
      <button onClick={onExport} style={ghost(t)}>Export my data first</button>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted }}>Type DELETE to confirm
        <input value={typed} onChange={e => { setTyped(e.target.value); setErr(''); }} autoCapitalize="characters" autoComplete="off" style={{ height: 42, borderRadius: 10, border: `1px solid ${ok ? t.danger : t.line}`, background: t.surface, color: t.ink, padding: '0 12px', fontSize: 15, letterSpacing: '0.08em' }} />
      </label>
      {err && <div style={{ fontSize: 12, color: t.danger }}>{err}</div>}
      <div style={{ marginTop: 'auto', display: 'flex', gap: 8 }}>
        <button onClick={onBack} style={{ ...ghost(t), flex: 1, height: 46 }}>Cancel</button>
        <button onClick={() => { void del(); }} disabled={!ok} style={{ flex: 2, height: 46, borderRadius: 14, border: 0, background: t.danger, color: t.dark ? '#1A0505' : '#FFFFFF', fontWeight: 800, fontSize: 15, cursor: ok ? 'pointer' : 'not-allowed', opacity: ok ? 1 : 0.4 }}>Delete my account</button>
      </div>
    </div>
  );
}

export function BlockedPage({ t, onBack }: { t: Theme; onBack: () => void }) {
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

export function LegalPage({ t, kind, onBack }: { t: Theme; kind: 'privacy' | 'terms'; onBack: () => void }) {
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
