import { useEffect, useRef, useState } from 'react';
import { SERIF, type Theme } from '../../lib/store';
import { api, errMsg, type GameInfo, type GameOptions, type RoundPrompt, type RoundReveal } from '../../lib/backend';
import { finishedAnswers } from '../../lib/backend/localGames';
import { GameMap, type Pin } from './GameMap';
import { PassCover, PrimaryBtn, Scores, TimerBar } from './ui';
import { feedback } from '../../lib/feedback';
import { Wrap, useDeadline } from './MysteryCountry';

export function PinDropDuel({ t, names, opts, onExit, onFinish }: { t: Theme; names: [string, string]; opts: GameOptions; onExit: () => void; onFinish: (scores: [number, number]) => void }) {
  const [game, setGame] = useState<GameInfo | null>(null);
  const [round, setRound] = useState(0);
  const [player, setPlayer] = useState<0 | 1>(0);
  const [phase, setPhase] = useState<'cover' | 'play' | 'reveal' | 'done'>('cover');
  const [prompt, setPrompt] = useState<RoundPrompt | null>(null);
  const [pin, setPin] = useState<{ lon: number; lat: number } | null>(null);
  const [reveal, setReveal] = useState<RoundReveal | null>(null);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const pinRef = useRef(pin); pinRef.current = pin;
  const sent = useRef(false);

  useEffect(() => { api.games.create('pin', names, opts).then(setGame).catch(e => setErr(errMsg(e))); }, []);

  const submit = async (p: { lon: number; lat: number } | null) => {
    if (!game || sent.current) return; sent.current = true;
    try { const r = await api.games.pin(game.id, round, player, p); feedback(r.points >= 600 ? 'success' : 'tap'); }
    catch { await api.games.forfeitTurn(game.id, round, player); }
    setScores(await api.games.scores(game.id));
    setPin(null); setPrompt(null);
    if (player === 0) { setPlayer(1); setPhase('cover'); }
    else { setReveal(await api.games.reveal(game.id, round)); setPhase('reveal'); }
  };
  // Time up locks whatever pin is on the map; leaving the app does the same
  const left = useDeadline(prompt, phase === 'play', () => { void submit(pinRef.current); });

  const start = async () => {
    if (!game) return;
    try { setPrompt(await api.games.openTurn(game.id, round, player)); sent.current = false; setPhase('play'); setErr(''); }
    catch (e) { setErr(errMsg(e)); }
  };
  const next = () => {
    if (!game) return;
    if (round + 1 >= game.rounds) { setAnswers(finishedAnswers(game.id)); setPhase('done'); onFinish(scores); return; }
    setRound(round + 1); setPlayer(0); setReveal(null); setPhase('cover');
  };

  if (!game) return <Wrap t={t} title="Pin Drop Duel" onExit={onExit}><div style={{ color: err ? '#FF6B6B' : t.muted, fontSize: 14 }}>{err || 'Setting up the game…'}</div></Wrap>;

  if (phase === 'done') {
    const w = scores[0] === scores[1] ? 'It\'s a tie' : `${names[scores[0] > scores[1] ? 0 : 1]} wins`;
    return (
      <Wrap t={t} title="Pin Drop Duel" onExit={onExit}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16, textAlign: 'center' }}>
          <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 32, fontWeight: 700 }}>{w}</div>
          <Scores names={names} scores={scores} t={t} />
          <div style={{ fontSize: 13, color: t.muted }}>Cities: {answers.join(', ')}</div>
        </div>
        <PrimaryBtn t={t} onClick={onExit}>Back to games</PrimaryBtn>
      </Wrap>
    );
  }

  const pins: Pin[] = phase === 'reveal' && reveal ? [
    ...(reveal.lat != null && reveal.lon != null ? [{ lat: reveal.lat, lon: reveal.lon, color: t.visited, name: reveal.answerName }] : []),
    ...reveal.players.map((r, i) => (r.pin ? { ...r.pin, color: i === 0 ? t.accent : t.wish, name: names[i].split(' ')[0] } : null)).filter(Boolean) as Pin[],
  ] : pin ? [{ ...pin, color: player === 0 ? t.accent : t.wish }] : [];

  return (
    <Wrap t={t} title={`Pin Drop Duel · Round ${round + 1}/${game.rounds}`} onExit={onExit}>
      <Scores names={names} scores={scores} turn={phase === 'reveal' ? undefined : player} t={t} />
      {phase === 'cover' && <PassCover t={t} name={names[player]} sub={`Round ${round + 1}. You get ${game.turnSeconds} seconds to drop your pin. The map has no names, and leaving the app locks your pin.`} onReady={() => { void start(); }} />}
      {phase !== 'cover' && <>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: t.muted }}>{phase === 'play' ? 'Tap where this city is' : 'Actual location'}</div>
          <div style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 700, color: t.ink }}>{phase === 'play' ? prompt?.cityName : reveal?.answerName}</div>
          {phase === 'reveal' && <div style={{ fontSize: 13, color: t.muted }}>{reveal?.answerCountry}</div>}
        </div>
        {phase === 'play' && <TimerBar left={left} total={game.turnSeconds} t={t} />}
        <div style={{ flex: 1, minHeight: 0, position: 'relative', borderRadius: 16, background: t.ocean, border: `1px solid ${t.line}`, overflow: 'hidden' }}>
          <GameMap kind="pin" pins={pins} onPick={phase === 'play' ? (lon, lat) => setPin({ lon, lat }) : undefined} t={t} />
        </div>
        {phase === 'play' ? (
          <PrimaryBtn t={t} disabled={!pin} onClick={() => { void submit(pin); }}>{pin ? 'Lock in my pin' : 'Tap the map to drop a pin'}</PrimaryBtn>
        ) : reveal && <>
          {reveal.players.map((r, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: t.ink }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: i === 0 ? t.accent : t.wish }} />{names[i]}</span>
              <span style={{ color: t.muted, fontVariantNumeric: 'tabular-nums' }}>{r.km == null ? 'No pin · +0' : `${r.km.toLocaleString('en')} km off · +${r.points}`}</span>
            </div>
          ))}
          <PrimaryBtn t={t} onClick={next}>{round + 1 >= game.rounds ? 'See final score' : 'Next round'}</PrimaryBtn>
        </>}
      </>}
    </Wrap>
  );
}
