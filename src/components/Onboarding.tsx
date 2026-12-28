import { useState, type ReactNode } from 'react';
import { setState, SERIF, type Theme } from '../lib/store';

const STEPS: { title: string; body: string; art: (t: Theme) => ReactNode }[] = [
  {
    title: 'Mark your world',
    body: 'Spin the globe and tap any country to mark it Traveled or Wants to go. Use the search bar to jump straight to one.',
    art: t => (
      <svg width="150" height="150" viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="40" fill={t.ocean} stroke={t.line} strokeWidth="2" />
        <path d="M30 35c8-6 18-4 22 2s-2 12 4 16 14-2 16 6-8 14-16 12" fill="none" stroke={t.visited} strokeWidth="9" strokeLinecap="round" />
        <path d="M22 60c6 2 10 8 8 14" fill="none" stroke={t.wish} strokeWidth="8" strokeLinecap="round" />
        <circle cx="66" cy="30" r="7" fill={t.accent} /><path d="M66 37v10" stroke={t.accent} strokeWidth="3" />
      </svg>
    ),
  },
  {
    title: 'Challenge friends',
    body: 'Play Mystery Country and Pin Drop Duel from the Friends tab. Timed turns and hidden answers keep it fair, and your head-to-head record is tracked.',
    art: t => (
      <svg width="150" height="150" viewBox="0 0 100 100" aria-hidden>
        <rect x="14" y="22" width="32" height="56" rx="7" fill={t.surface} stroke={t.accent} strokeWidth="2.5" />
        <rect x="54" y="22" width="32" height="56" rx="7" fill={t.surface} stroke={t.wish} strokeWidth="2.5" />
        <path d="M30 40c0-4 6-4 6 0s-6 4-6 9M33 56v1" stroke={t.ink} strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M70 58s-7-6-7-12a7 7 0 0 1 14 0c0 6-7 12-7 12z" fill={t.wish} />
      </svg>
    ),
  },
  {
    title: 'Earn badges, see your stats',
    body: 'Unlock achievements for travel, regions and wins. Check Home for your stats and your shareable year in review.',
    art: t => (
      <svg width="150" height="150" viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="44" r="24" fill={t.visited} />
        <path d="M50 30l4.5 9.3 10.2 1.5-7.4 7.2 1.8 10.2L50 53.4l-9.1 4.8 1.8-10.2-7.4-7.2 10.2-1.5z" fill="#fff" />
        <path d="M38 66l-6 18 10-4 6 8 4-20M62 66l6 18-10-4-6 8-4-20" fill={t.accent} />
      </svg>
    ),
  },
];

export function Onboarding({ t }: { t: Theme }) {
  const [i, setI] = useState(0);
  const finish = () => setState(st => ({ ...st, onboarded: true }));
  const step = STEPS[i];
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 50, background: t.bg, display: 'flex', flexDirection: 'column', padding: '64px 24px 32px' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button onClick={finish} style={{ border: 0, background: 'none', color: t.muted, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Skip</button>
      </div>
      <div key={i} className="wf-screen" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 22, textAlign: 'center' }}>
        <div style={{ width: 200, height: 200, borderRadius: '50%', display: 'grid', placeItems: 'center', background: t.surface, border: `1px solid ${t.line}`, boxShadow: `0 0 40px ${t.accent}55` }}>{step.art(t)}</div>
        <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 28, fontWeight: 700 }}>{step.title}</div>
        <div style={{ fontSize: 15, color: t.muted, lineHeight: 1.5, maxWidth: 320 }}>{step.body}</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 20 }}>
        {STEPS.map((_, k) => <span key={k} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, background: k === i ? t.visited : t.line, transition: 'width .2s' }} />)}
      </div>
      <button className="wf-glow" onClick={() => (i < STEPS.length - 1 ? setI(i + 1) : finish())} style={{ height: 50, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>
        {i < STEPS.length - 1 ? 'Next' : 'Start exploring'}
      </button>
    </div>
  );
}
