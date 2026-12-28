import { useEffect, useRef, useState } from 'react';
import { countryName, SERIF, type Theme } from '../../lib/store';
import { api, errMsg, type GameInfo, type GameOptions, type GuessResult, type RoundPrompt, type RoundReveal } from '../../lib/backend';
import { finishedAnswers } from '../../lib/backend/localGames';
import { GameMap } from './GameMap';
import { Flag } from './quiz';
import { CountryPicker, PassCover, PrimaryBtn, Scores, TimerBar } from './ui';
import { feedback } from '../../lib/feedback';

/** Seconds left from the turn's fixed deadline. Leaving the app or running out of time forfeits (0 points). */
export function useDeadline(prompt: RoundPrompt | null, active: boolean, onExpire: () => void) {
  const [left, setLeft] = useState(0);
  const cb = useRef(onExpire); cb.current = onExpire;
  useEffect(() => {
    if (!prompt || !active) return;
    let fired = false;
    const fire = () => { if (!fired) { fired = true; cb.current(); } };
    const tick = () => { const l = Math.max(0, Math.ceil((prompt.deadline - Date.now()) / 1000)); setLeft(l); if (l <= 0) fire(); };
    tick();
    const id = setInterval(tick, 250);
    const vis = () => { if (document.hidden) fire(); };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pagehide', fire);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', fire); };
  }, [prompt, active]);
  return left;
}

const MODE_LABEL = { outline: 'Outline', flag: 'Flag', capital: 'Capital', landmark: 'Landmark' } as const;

export function MysteryCountry({ t, names, opts, onExit, onFinish }: { t: Theme; names: [string, string]; opts: GameOptions; onExit: () => void; onFinish: (scores: [number, number]) => void }) {
  const [game, setGame] = useState<GameInfo | null>(null);
  const [round, setRound] = useState(0);
  const [player, setPlayer] = useState<0 | 1>(0);
  const [phase, setPhase] = useState<'cover' | 'play' | 'reveal' | 'done'>('cover');
  const [prompt, setPrompt] = useState<RoundPrompt | null>(null);
  const [guesses, setGuesses] = useState<{ code: string; r: GuessResult }[]>([]);
  const [reveal, setReveal] = useState<RoundReveal | null>(null);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [lastForfeit, setLastForfeit] = useState(false);
  const busy = useRef(false);
  const finished = useRef(false);

  useEffect(() => { api.games.create('mystery', names, opts).then(setGame).catch(e => setErr(errMsg(e))); }, []);

  const afterTurn = async (forfeited = false) => {
    if (!game || finished.current) return; finished.current = true;
    setLastForfeit(forfeited);
    setScores(await api.games.scores(game.id));
    setGuesses([]); setPrompt(null);
    if (player === 0) { setPlayer(1); setPhase('cover'); }
    else { setReveal(await api.games.reveal(game.id, round)); setPhase('reveal'); }
  };
  const expire = async () => {
    if (!game || finished.current) return;
    await api.games.forfeitTurn(game.id, round, player);
    await afterTurn(true);
  };
  const left = useDeadline(prompt, phase === 'play', () => { void expire(); });

  const start = async () => {
    if (!game) return;
    try { setPrompt(await api.games.openTurn(game.id, round, player)); finished.current = false; setPhase('play'); setErr(''); setLastForfeit(false); }
    catch (e) { setErr(errMsg(e)); }
  };
  const guess = async (code: string) => {
    if (!game || busy.current || finished.current) return; busy.current = true;
    try {
      const r = await api.games.guess(game.id, round, player, code);
      feedback(r.correct ? 'success' : 'wrong');
      setGuesses(g => [...g, { code, r }]);
      if (r.done) setTimeout(() => { void afterTurn(false); }, 900);
    } catch (e) {
      setErr(errMsg(e));
      if (errMsg(e) === 'Time is up.') void afterTurn(true);
    } finally { busy.current = false; }
  };
  const next = () => {
    if (!game) return;
    if (round + 1 >= game.rounds) { setAnswers(finishedAnswers(game.id)); setPhase('done'); onFinish(scores); return; }
    setRound(round + 1); setPlayer(0); setReveal(null); setPhase('cover');
  };

  const title = `Mystery Country · ${MODE_LABEL[opts.mode ?? 'outline']}`;
  if (!game) return <Wrap t={t} title={title} onExit={onExit}><div style={{ color: err ? '#FF6B6B' : t.muted, fontSize: 14 }}>{err || 'Setting up the game…'}</div></Wrap>;

  if (phase === 'done') {
    const w = scores[0] === scores[1] ? 'It\'s a tie' : `${names[scores[0] > scores[1] ? 0 : 1]} wins`;
    return (
      <Wrap t={t} title={title} onExit={onExit}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16, textAlign: 'center' }}>
          <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 32, fontWeight: 700 }}>{w}</div>
          <Scores names={names} scores={scores} t={t} />
          <div style={{ fontSize: 12, color: t.muted, lineHeight: 1.4 }}>Answers: {answers.join(', ')}</div>
        </div>
        <PrimaryBtn t={t} onClick={onExit}>Back to games</PrimaryBtn>
      </Wrap>
    );
  }

  const choice = game.style === 'choice';
  const picked = guesses[0];
  const solved = guesses.some(g => g.r.correct);
  const last = guesses[guesses.length - 1]?.r;
  const rules = choice
    ? `${game.turnSeconds} seconds, one pick from six. Faster correct answers score more.`
    : `${game.turnSeconds} seconds and 6 guesses.`;

  return (
    <Wrap t={t} title={`${title} · ${round + 1}/${game.rounds}`} onExit={onExit}>
      <Scores names={names} scores={scores} turn={phase === 'reveal' ? undefined : player} t={t} />
      {phase === 'cover' && (
        <PassCover t={t} name={names[player]}
          sub={`${lastForfeit ? 'Last turn was forfeited (left the app or ran out of time): 0 points. ' : ''}Round ${round + 1}. ${rules} Leaving the app counts as no answer and 0 points.`}
          onReady={() => { void start(); }} />
      )}

      {phase === 'play' && prompt && <>
        <TimerBar left={left} total={game.turnSeconds} t={t} />
        <div style={{ flex: 1, minHeight: 0, position: 'relative', borderRadius: 16, background: t.surface, border: `1px solid ${t.line}`, overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
          {prompt.outlineKey && <GameMap kind="outline" target={prompt.outlineKey} t={t} />}
          {prompt.flagCode && <Flag code={prompt.flagCode} width={230} />}
          {prompt.capital && (
            <div style={{ textAlign: 'center', padding: 16 }}>
              <div style={{ fontSize: 13, color: t.muted }}>This is the capital of which country?</div>
              <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 700, marginTop: 6 }}>{prompt.capital}</div>
            </div>
          )}
          {prompt.landmark && (
            <div style={{ textAlign: 'center', padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 72, height: 72, borderRadius: 22, display: 'grid', placeItems: 'center', background: t.visited, boxShadow: `0 0 24px ${t.visited}88` }}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={t.bg} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {prompt.landmark.kind === 'nature' && <><path d="M3 20l6-11 4 7 3-4 5 8z" /><circle cx="17" cy="6" r="2" /></>}
                  {prompt.landmark.kind === 'ancient' && <path d="M4 9h16M5 9l7-5 7 5M6 9v9M10 9v9M14 9v9M18 9v9M4 20h16" />}
                  {prompt.landmark.kind === 'built' && <><path d="M12 3l2 6h-4zM9 9h6l2 11H7z" /><path d="M8.5 15h7" /></>}
                </svg>
              </span>
              <div style={{ fontSize: 13, color: t.muted }}>Which country is this landmark in?</div>
              <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 28, fontWeight: 700, lineHeight: 1.15 }}>{prompt.landmark.name}</div>
            </div>
          )}
          {!prompt.capital && !prompt.landmark && <div style={{ position: 'absolute', top: 10, left: 12, fontSize: 12, color: t.muted }}>Which country is this?</div>}
          {!choice && (
            <div style={{ position: 'absolute', bottom: 10, left: 12, right: 12, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(last?.hints ?? []).map(h => <span key={h} style={{ fontSize: 12, padding: '4px 8px', borderRadius: 999, background: t.accent, color: t.accentInk, fontWeight: 600 }}>{h}</span>)}
            </div>
          )}
        </div>

        {choice && prompt.choices ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {prompt.choices.map(c => {
              const mine = picked?.code === c.code;
              const bg = mine ? (picked.r.correct ? t.visited : '#FF6B6B') : t.surface;
              return (
                <button key={c.code} disabled={!!picked} onClick={() => { setErr(''); void guess(c.code); }}
                  style={{ minHeight: 48, padding: '8px 10px', borderRadius: 12, border: `1.5px solid ${mine ? bg : t.line}`, background: bg, color: mine ? t.bg : t.ink, fontSize: 14, fontWeight: 600, cursor: picked ? 'default' : 'pointer', textAlign: 'center', opacity: picked && !mine ? 0.55 : 1 }}>
                  {c.name}
                </button>
              );
            })}
            <div style={{ gridColumn: '1 / -1', minHeight: 18, fontSize: 13, textAlign: 'center', color: err ? '#FF6B6B' : picked ? (picked.r.correct ? t.visited : '#FF6B6B') : t.muted }}>
              {err || (picked ? (picked.r.correct ? `Correct · +${picked.r.points}` : 'Wrong · +0') : 'Pick one answer')}
            </div>
          </div>
        ) : <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minHeight: 92 }}>
            {guesses.slice(-3).map(({ code, r }) => (
              <div key={code} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: t.ink }}>
                <span style={{ width: 8, height: 8, borderRadius: 4, background: r.correct ? t.visited : '#FF6B6B' }} />
                <span style={{ flex: 1 }}>{countryName(code)}</span>
                {r.correct ? <b style={{ color: t.visited }}>Correct · +{r.points}</b> : <>
                  <span style={{ color: t.muted, fontVariantNumeric: 'tabular-nums' }}>{r.km.toLocaleString('en')} km</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" style={{ transform: `rotate(${r.deg}deg)` }} aria-label={r.dirLabel}><path d="M12 3l6 9h-4v9h-4v-9H6z" fill={t.wish} /></svg>
                </>}
              </div>
            ))}
            <div style={{ fontSize: 12, color: err ? '#FF6B6B' : t.muted }}>{err || `${game.maxGuesses - guesses.length} guesses left`}</div>
          </div>
          <CountryPicker t={t} exclude={guesses.map(g => g.code)} onPick={c => { setErr(''); void guess(c); }} disabled={solved || guesses.length >= game.maxGuesses} />
        </>}
      </>}

      {phase === 'reveal' && reveal && <>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 16, background: t.surface, border: `1px solid ${t.line}` }}>
          <div style={{ fontSize: 12, color: t.muted }}>The answer was</div>
          {opts.mode === 'flag' && answers.length === 0 && null}
          <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 700, textAlign: 'center' }}>{reveal.answerName}</div>
          {reveal.answerCountry && <div style={{ fontSize: 13, color: t.muted }}>{reveal.answerCountry}</div>}
        </div>
        {reveal.players.map((r, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: t.ink, gap: 8 }}>
            <span>{names[i]}</span>
            <span style={{ color: r.solved ? t.visited : r.forfeited ? '#FF6B6B' : t.muted, textAlign: 'right' }}>
              {r.forfeited ? 'No answer (left or timed out) · +0'
                : r.solved ? (choice ? `Correct · +${r.points}` : `Solved in ${r.guesses} · +${r.points}`)
                : choice && r.pick ? `Picked ${countryName(r.pick)} · +0` : 'Not solved · +0'}
            </span>
          </div>
        ))}
        <PrimaryBtn t={t} onClick={next}>{round + 1 >= game.rounds ? 'See final score' : 'Next round'}</PrimaryBtn>
      </>}
    </Wrap>
  );
}

export const Wrap = ({ t, title, onExit, children }: { t: Theme; title: string; onExit: () => void; children: React.ReactNode }) => (
  <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '0 16px 12px', background: t.bg }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button onClick={onExit} aria-label="Quit game" style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      <div style={{ fontWeight: 700, fontSize: 14, color: t.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
    </div>
    {children}
  </div>
);
