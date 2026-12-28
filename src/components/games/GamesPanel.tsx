import { useState, type ReactNode } from 'react';
import { useStore, setState, themeOf, SERIF, type Theme } from '../../lib/store';
import type { AnswerStyle, GameOptions, MysteryMode } from '../../lib/backend';
import { GAMES_KEY, loadGames, type GameResult } from '../../lib/badges';
import { CelebrationCard } from '../Celebrations';
import { MysteryCountry } from './MysteryCountry';
import { PinDropDuel } from './PinDropDuel';

type G = 'mystery' | 'pin';
type Result = GameResult;
const KEY = GAMES_KEY;
const load = loadGames;

export function GamesPanel({ initialOpp }: { initialOpp?: string } = {}) {
  const s = useStore(); const t = themeOf(s.theme);
  const me = s.user?.name ?? 'You';
  const [opp, setOpp] = useState(initialOpp ?? s.friends[0]?.name ?? 'Player 2');
  const [win, setWin] = useState<{ title: string; name: string; desc: string } | null>(null);
  const [game, setGame] = useState<G | null>(null);
  const [setup, setSetup] = useState<G | null>(null);
  const [mode, setMode] = useState<MysteryMode>('outline');
  const [style, setStyle] = useState<AnswerStyle>('choice');
  const [rounds, setRounds] = useState<5 | 10>(5);
  const [history, setHistory] = useState<Result[]>(load);
  const names: [string, string] = [me, opp];
  const opts: GameOptions = { rounds, mode, style };

  const finish = (g: G) => (sc: [number, number]) => {
    const n = [{ g, mode: g === 'mystery' ? mode : undefined, vs: opp, me: sc[0], them: sc[1], rounds, at: Date.now() }, ...history].slice(0, 100);
    setHistory(n); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* ignore */ }
    setState(st => ({ ...st, gameRev: (st.gameRev ?? 0) + 1 }));
    if (sc[0] > sc[1]) setWin({ title: 'Victory', name: `You beat ${opp}`, desc: `${sc[0].toLocaleString('en')} to ${sc[1].toLocaleString('en')}` });
  };

  const winCard = win && <CelebrationCard t={t} title={win.title} name={win.name} desc={win.desc} sound="win" onClose={() => setWin(null)} />;
  if (game === 'mystery') return <>{winCard}<MysteryCountry t={t} names={names} opts={opts} onExit={() => setGame(null)} onFinish={finish('mystery')} /></>;
  if (game === 'pin') return <>{winCard}<PinDropDuel t={t} names={names} opts={opts} onExit={() => setGame(null)} onFinish={finish('pin')} /></>;

  // Head-to-head record vs the selected opponent
  const vs = history.filter(h => h.vs === opp);
  const w = vs.filter(h => h.me > h.them).length, l = vs.filter(h => h.me < h.them).length, d = vs.length - w - l;
  const streak = (() => { let n = 0; for (const h of vs) { if (h.me > h.them) n++; else break; } return n; })();

  if (setup) {
    return (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 14, marginTop: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button onClick={() => setSetup(null)} aria-label="Back" style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 700, color: t.ink }}>{setup === 'mystery' ? 'Mystery Country' : 'Pin Drop Duel'}</div>
        </div>
        {setup === 'mystery' && <>
          <Field t={t} label="Mode">
            <Pills<MysteryMode> t={t} value={mode} onChange={setMode} items={[['outline', 'Outline'], ['flag', 'Flag'], ['capital', 'Capital'], ['landmark', 'Landmark']]} />
          </Field>
          <Field t={t} label="Answer style">
            <Pills<AnswerStyle> t={t} value={style} onChange={setStyle} items={[['choice', '6 choices'], ['type', 'Type it']]} />
            <div style={{ fontSize: 12, color: t.muted, marginTop: 6 }}>
              {style === 'choice' ? 'One pick from six options against a short timer. Faster correct answers score more.' : 'Up to 6 typed guesses with distance hints and a longer timer.'}
            </div>
          </Field>
        </>}
        <Field t={t} label="Rounds">
          <Pills t={t} value={String(rounds) as '5' | '10'} onChange={v => setRounds(v === '10' ? 10 : 5)} items={[['5', '5 rounds'], ['10', '10 rounds']]} />
        </Field>
        <div style={{ fontSize: 12, color: t.muted, lineHeight: 1.45 }}>
          Playing {opp}. Leaving the app during your turn counts as no answer and 0 points.
        </div>
        <div style={{ marginTop: 'auto', marginBottom: 12 }}>
          <button className="wf-glow" onClick={() => { setGame(setup); setSetup(null); }} style={{ width: '100%', height: 48, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>Start game</button>
        </div>
      </div>
    );
  }

  const cards: { id: G; title: string; desc: string; icon: ReactNode; c: string }[] = [
    { id: 'mystery', title: 'Mystery Country', desc: 'Outline, flag, capital or landmark. Six choices or type it.', c: t.visited,
      icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l5-3 6 3 5-3v13l-5 3-6-3-5 3z" /><path d="M10.5 10a1.8 1.8 0 1 1 2.4 1.7c-.6.2-.9.7-.9 1.3M12 15.5v.01" /></svg> },
    { id: 'pin', title: 'Pin Drop Duel', desc: 'Drop a pin on a blank map. Closest wins.', c: t.wish,
      icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></svg> },
  ];

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
      {winCard}
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted }}>
        Play against (pass the phone)
        <select value={opp} onChange={e => setOpp(e.target.value)} style={{ height: 40, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 10px', fontSize: 15 }}>
          {s.friends.map(f => <option key={f.handle} value={f.name}>{f.name}</option>)}
          <option value="Player 2">Someone else</option>
        </select>
      </label>

      {/* Head-to-head tracker */}
      <div className="wf-glow" style={{ borderRadius: 16, padding: 12, background: t.surface, border: `1px solid ${t.line}` }}>
        <div style={{ fontSize: 12, color: t.muted }}>Head to head vs {opp}</div>
        <div style={{ display: 'flex', alignItems: 'center', marginTop: 6 }}>
          <H2H t={t} n={w} label="Wins" c={t.visited} />
          <H2H t={t} n={d} label="Draws" c={t.muted} />
          <H2H t={t} n={l} label="Losses" c="#FF6B6B" />
        </div>
        <div style={{ height: 6, borderRadius: 3, background: t.line, overflow: 'hidden', display: 'flex', marginTop: 8 }}>
          {vs.length > 0 && <>
            <div style={{ width: `${(w / vs.length) * 100}%`, background: t.visited }} />
            <div style={{ width: `${(d / vs.length) * 100}%`, background: t.muted }} />
            <div style={{ width: `${(l / vs.length) * 100}%`, background: '#FF6B6B' }} />
          </>}
        </div>
        <div style={{ fontSize: 12, color: t.muted, marginTop: 6 }}>
          {vs.length === 0 ? 'No games yet. Start one below.' : streak > 1 ? `${streak} wins in a row` : `${vs.length} game${vs.length === 1 ? '' : 's'} played`}
        </div>
      </div>

      {cards.map(c => (
        <button key={c.id} onClick={() => setSetup(c.id)} style={{ display: 'flex', gap: 12, alignItems: 'center', textAlign: 'left', padding: 12, borderRadius: 16, border: `1px solid ${t.line}`, background: t.surface, cursor: 'pointer' }}>
          <span style={{ width: 44, height: 44, borderRadius: 13, flexShrink: 0, display: 'grid', placeItems: 'center', background: c.c, color: t.bg, boxShadow: `0 0 14px ${c.c}88` }}>{c.icon}</span>
          <span>
            <span style={{ display: 'block', fontFamily: SERIF, fontSize: 17, fontWeight: 700, color: t.ink }}>{c.title}</span>
            <span style={{ display: 'block', fontSize: 12, color: t.muted, marginTop: 2 }}>{c.desc}</span>
          </span>
        </button>
      ))}

      <div style={{ marginTop: 'auto', borderTop: `1px solid ${t.line}`, paddingTop: 8 }}>
        <div style={{ fontSize: 12, color: t.muted, marginBottom: 4 }}>Recent games</div>
        {history.slice(0, 2).map((h, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: t.ink, padding: '2px 0' }}>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.g === 'mystery' ? `Mystery ${h.mode ?? ''}` : 'Pin Drop'} vs {h.vs}</span>
            <span style={{ color: h.me > h.them ? t.visited : h.me < h.them ? '#FF6B6B' : t.muted, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{h.me} – {h.them}</span>
          </div>
        ))}
        {history.length === 0 && <div style={{ fontSize: 13, color: t.muted }}>None yet</div>}
      </div>
    </div>
  );
}

const H2H = ({ t, n, label, c }: { t: Theme; n: number; label: string; c: string }) => (
  <div style={{ flex: 1, textAlign: 'center' }}>
    <div style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 700, color: c, fontVariantNumeric: 'tabular-nums' }}>{n}</div>
    <div style={{ fontSize: 12, color: t.muted }}>{label}</div>
  </div>
);
const Field = ({ t, label, children }: { t: Theme; label: string; children: ReactNode }) => (
  <div><div style={{ fontSize: 12, color: t.muted, marginBottom: 6 }}>{label}</div>{children}</div>
);
function Pills<T extends string>({ t, value, onChange, items }: { t: Theme; value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      {items.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} style={{ flex: 1, minWidth: 0, height: 42, padding: '0 4px', borderRadius: 12, fontSize: items.length > 3 ? 13 : 14, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', border: `1.5px solid ${value === v ? t.accent : t.line}`, background: value === v ? t.accent : t.surface, color: value === v ? t.accentInk : t.ink }}>{l}</button>
      ))}
    </div>
  );
}
