import { useEffect, useRef, useState } from 'react';
import { SERIF, setState, type Theme } from '../../lib/store';
import { answerDaily, DAILY_LABEL, forfeitDaily, isDailyResult, openDaily, type DailyPrompt, type DailyResult } from '../../lib/daily';
import { feedback } from '../../lib/feedback';
import { GameMap } from './GameMap';
import { Flag } from './quiz';
import { useDeadline, Wrap } from './MysteryCountry';
import { PrimaryBtn, TimerBar } from './ui';

/** Solo question for today. One pick, a fixed clock, and no second try. */
export function DailyChallenge({ t, onExit }: { t: Theme; onExit: () => void }) {
  const [prompt, setPrompt] = useState<DailyPrompt | null>(null);
  const [result, setResult] = useState<DailyResult | null>(null);
  const [err, setErr] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const done = useRef(false);

  useEffect(() => {
    const opened = openDaily();
    if (isDailyResult(opened)) setResult(opened);
    else setPrompt(opened);
  }, []);

  const finish = (r: DailyResult) => {
    if (done.current) return;
    done.current = true;
    setResult(r);
    setPrompt(null);
    feedback(r.correct ? 'success' : 'wrong');
    setState(st => ({ ...st, gameRev: (st.gameRev ?? 0) + 1 }));
  };

  const expire = () => { const r = forfeitDaily(); if (r) finish(r); };
  const left = useDeadline(prompt ? { round: 0, openedAt: prompt.deadline - prompt.seconds * 1000, deadline: prompt.deadline } : null, !!prompt && !result, expire);

  const guess = (code: string) => {
    if (done.current || picked) return;
    setPicked(code);
    try { finish(answerDaily(code)); }
    catch (e) { setPicked(null); setErr(e instanceof Error ? e.message : 'Try again.'); }
  };

  const quit = () => {
    if (prompt && !result && !done.current) { done.current = true; forfeitDaily(); }
    onExit();
  };

  const title = `Daily · ${DAILY_LABEL[prompt?.mode ?? result?.mode ?? 'outline']}`;

  if (result) {
    const headline = result.forfeited ? 'No answer' : result.correct ? 'Correct' : 'Not this time';
    return (
      <Wrap t={t} title={title} onExit={onExit}>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, textAlign: 'center' }}>
          <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 32, fontWeight: 700 }}>{headline}</div>
          <div style={{ fontFamily: SERIF, fontSize: 28, fontWeight: 700, color: result.correct ? t.visited : t.muted, fontVariantNumeric: 'tabular-nums' }}>+{result.points}</div>
          <div style={{ fontSize: 13, color: t.muted }}>{result.forfeited ? 'Left the app or the time ran out.' : result.correct ? 'Faster answers score more, up to 1,000.' : 'One try a day.'}</div>
          <div style={{ marginTop: 10, fontSize: 12, color: t.muted }}>The answer was</div>
          <div style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 700, color: t.ink }}>{result.answerName}</div>
          {result.detail && <div style={{ fontSize: 13, color: t.muted }}>{result.detail}</div>}
          <div style={{ marginTop: 8, fontSize: 14, color: t.ink }}>Streak {result.streak} {result.streak === 1 ? 'day' : 'days'} · best {result.best}</div>
        </div>
        <PrimaryBtn t={t} onClick={onExit}>Back to games</PrimaryBtn>
      </Wrap>
    );
  }

  if (!prompt) return <Wrap t={t} title="Daily challenge" onExit={onExit}><div style={{ color: t.muted, fontSize: 14 }}>Setting up today's question…</div></Wrap>;

  return (
    <Wrap t={t} title={title} onExit={quit}>
      <TimerBar left={left} total={prompt.seconds} t={t} />
      <div style={{ flex: 1, minHeight: 0, position: 'relative', borderRadius: 16, background: t.surface, border: `1px solid ${t.line}`, overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
        {prompt.outlineKey && <GameMap kind="outline" target={prompt.outlineKey} t={t} />}
        {prompt.flagCode && <Flag code={prompt.flagCode} width={200} />}
        {prompt.capital && (
          <div style={{ textAlign: 'center', padding: 16 }}>
            <div style={{ fontSize: 13, color: t.muted }}>This is the capital of which country?</div>
            <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 28, fontWeight: 700, marginTop: 6 }}>{prompt.capital}</div>
          </div>
        )}
        {prompt.landmark && (
          <div style={{ textAlign: 'center', padding: 16 }}>
            <div style={{ fontSize: 13, color: t.muted }}>Which country is this landmark in?</div>
            <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 700, lineHeight: 1.15, marginTop: 6 }}>{prompt.landmark.name}</div>
            <div style={{ fontSize: 12, color: t.muted, marginTop: 4 }}>{prompt.landmark.region}</div>
          </div>
        )}
        {!prompt.capital && !prompt.landmark && <div style={{ position: 'absolute', top: 10, left: 12, fontSize: 12, color: t.muted }}>Which country is this?</div>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {prompt.choices.map(c => {
          const mine = picked === c.code;
          return (
            <button key={c.code} disabled={!!picked} onClick={() => guess(c.code)}
              style={{ minHeight: 44, padding: '6px 8px', borderRadius: 12, border: `1.5px solid ${mine ? t.accent : t.line}`, background: mine ? t.accent : t.surface, color: mine ? t.accentInk : t.ink, fontSize: 14, fontWeight: 600, cursor: picked ? 'default' : 'pointer' }}>
              {c.name}
            </button>
          );
        })}
      </div>
      <div style={{ minHeight: 18, fontSize: 12, textAlign: 'center', color: err ? t.danger : t.muted }}>{err || 'One pick. Leaving the app scores 0.'}</div>
    </Wrap>
  );
}
