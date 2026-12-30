import { useState } from 'react';
import { useStore, themeOf, COUNTRIES, SERIF } from '../lib/store';
import { api } from '../lib/backend';
import { feedback } from '../lib/feedback';
import { TripSheet } from './TripSheet';

/** Floating "+" sheet: find a country, then mark it Traveled / Wants to go, or log a trip. Works from any tab. */
export function QuickAdd({ onClose }: { onClose: () => void }) {
  const s = useStore(); const t = themeOf(s.theme);
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<{ code: string; name: string } | null>(null);
  const [trip, setTrip] = useState<string | null>(null);
  const qq = q.trim().toLowerCase();
  const hits = qq ? COUNTRIES.filter(c => c.name.toLowerCase().includes(qq))
    .sort((a, b) => (a.name.toLowerCase().startsWith(qq) ? 0 : 1) - (b.name.toLowerCase().startsWith(qq) ? 0 : 1)).slice(0, 6) : [];

  if (trip) return <div style={{ position: 'absolute', inset: 0, zIndex: 70, background: t.bg, display: 'flex', flexDirection: 'column', paddingTop: 8 }}><TripSheet code={trip} onClose={onClose} /></div>;

  const mark = async (kind: 'visited' | 'wish') => {
    if (!pick) return;
    await api.places.mark(pick.code, kind);
    feedback(kind === 'visited' ? 'success' : 'tap');
    onClose();
  };
  const st = pick ? (s.visited.includes(pick.code) ? 'visited' : s.wish.includes(pick.code) ? 'wish' : null) : null;

  return (
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 70, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'flex-end' }}>
      <style>{`@keyframes wfSheetUp{from{transform:translateY(100%)}to{transform:none}}`}</style>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label="Add a place"
        style={{ width: '100%', background: t.surface, borderRadius: '24px 24px 0 0', padding: '10px 16px 22px', border: `1px solid ${t.line}`, animation: 'wfSheetUp .28s cubic-bezier(.2,.9,.3,1) both', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 360 }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: t.line, margin: '0 auto' }} />
        <div style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 800, color: t.ink }}>{pick ? pick.name : 'Add a place'}</div>
        {!pick ? <>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, height: 46, borderRadius: 14, border: `1px solid ${t.line}`, background: t.bg, padding: '0 14px' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Country</span>
            <input autoFocus value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && hits[0]) setPick({ code: hits[0].code, name: hits[0].name }); }}
              placeholder="Which country?" style={{ flex: 1, border: 0, outline: 'none', background: 'transparent', color: t.ink, fontSize: 16 }} />
          </label>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {hits.map(c => (
              <button key={c.code} onClick={() => { setPick({ code: c.code, name: c.name }); feedback('tap'); }} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 4px', border: 0, borderTop: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontSize: 15, cursor: 'pointer', textAlign: 'left' }}>
                <span>{c.name}</span>
                <span style={{ fontSize: 12, color: s.visited.includes(c.code) ? t.visited : s.wish.includes(c.code) ? t.wish : t.muted }}>
                  {s.visited.includes(c.code) ? 'Traveled' : s.wish.includes(c.code) ? 'Wants to go' : c.continent}
                </span>
              </button>
            ))}
            {!qq && <div style={{ fontSize: 13, color: t.muted, padding: '8px 4px' }}>Start typing a country name.</div>}
            {qq && hits.length === 0 && <div style={{ fontSize: 13, color: t.muted, padding: '8px 4px' }}>No country matches "{q}"</div>}
          </div>
        </> : <>
          <div style={{ display: 'flex', gap: 10 }}>
            <BigBtn on={st === 'visited'} c={t.visited} ink={t.bg} line={t.line} txt={t.ink} onClick={() => { void mark('visited'); }} label="I've been here" />
            <BigBtn on={st === 'wish'} c={t.wish} ink={t.bg} line={t.line} txt={t.ink} onClick={() => { void mark('wish'); }} label="I want to go" />
          </div>
          <button onClick={() => setTrip(pick.code)} style={{ height: 48, borderRadius: 14, border: `1px solid ${t.accent}`, background: 'transparent', color: t.ink, fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>Log a trip here</button>
          <button onClick={() => setPick(null)} style={{ border: 0, background: 'none', color: t.muted, fontSize: 14, cursor: 'pointer' }}>Pick a different country</button>
        </>}
      </div>
    </div>
  );
}
const BigBtn = ({ on, c, ink, line, txt, onClick, label }: { on: boolean; c: string; ink: string; line: string; txt: string; onClick: () => void; label: string }) => (
  <button onClick={onClick} aria-pressed={on} style={{ flex: 1, height: 64, borderRadius: 16, border: `1.5px solid ${on ? c : line}`, background: on ? c : 'transparent', color: on ? ink : txt, fontWeight: 800, fontSize: 15, cursor: 'pointer', boxShadow: on ? `0 0 18px ${c}88` : 'none' }}>{label}</button>
);
