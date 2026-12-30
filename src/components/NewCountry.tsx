import { useEffect, useRef, useState } from 'react';
import { useStore, themeOf, countryName, SERIF } from '../lib/store';
import { Confetti } from './Celebrations';
import { feedback } from '../lib/feedback';
import { Stamp } from './passport/Stamp';
import { PageArt } from './passport/FlipBook';

/**
 * Stamp moment: when you mark a new country Traveled, its passport stamp
 * slams onto a passport page (thud + confetti), then flies down into the Me tab.
 */
export function NewCountryCelebration({ onOpenPassport }: { onOpenPassport?: () => void }) {
  const s = useStore(); const t = themeOf(s.theme);
  const prev = useRef<Set<string> | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [phase, setPhase] = useState<'slam' | 'fly'>('slam');

  useEffect(() => {
    const now = new Set(s.visited);
    if (prev.current) {
      const added = s.visited.filter(c => !prev.current!.has(c));
      if (added.length === 1) { setCode(added[0]); setPhase('slam'); } // one at a time; skip bulk changes like reset
    }
    prev.current = now;
  }, [s.visited]);

  useEffect(() => {
    if (!code) return;
    const a = setTimeout(() => feedback('cover'), 260);           // thud as the stamp lands
    const b = setTimeout(() => setPhase('fly'), 2300);             // then it heads to your passport
    const c = setTimeout(() => setCode(null), 3000);
    return () => { clearTimeout(a); clearTimeout(b); clearTimeout(c); };
  }, [code]);
  if (!code) return null;
  const n = s.visited.length;

  return (
    <div onClick={() => setPhase('fly')} style={{ position: 'absolute', inset: 0, zIndex: 58, display: 'grid', placeItems: 'center', background: phase === 'fly' ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,.45)', transition: 'background .5s', cursor: 'pointer' }}>
      <style>{`
        @keyframes wfPageIn{from{transform:translateY(30px) rotate(-2deg);opacity:0}to{transform:rotate(-2deg);opacity:1}}
        @keyframes wfSlam{0%{transform:scale(2.6) rotate(-22deg);opacity:0;filter:blur(2px)}40%{transform:scale(.9) rotate(-6deg);opacity:1;filter:none}55%{transform:scale(1.06) rotate(-8deg)}70%,100%{transform:scale(1) rotate(-7deg)}}
        @keyframes wfShake{0%,100%{transform:rotate(-2deg)}30%{transform:translate(1px,2px) rotate(-1.6deg)}60%{transform:translate(-1px,-1px) rotate(-2.3deg)}}
        @keyframes wfFly{0%{transform:none;opacity:1}100%{transform:translate(110px, 420px) scale(.12) rotate(25deg);opacity:.2}}
        @keyframes wfInk{0%{transform:scale(.4);opacity:.0}35%{transform:scale(1);opacity:.25}100%{transform:scale(1.25);opacity:0}}
      `}</style>
      {phase === 'slam' && <Confetti colors={[t.visited, t.wish, t.accent, '#FFD54A', '#FFFFFF']} />}
      <div style={{ animation: phase === 'fly' ? 'wfFly .7s cubic-bezier(.5,0,.75,0) forwards' : undefined }}>
        <div style={{ position: 'relative', width: 270, height: 330, borderRadius: 16, overflow: 'hidden', background: '#F4EEDC', boxShadow: 'inset 0 0 0 1px #D9CFB2, 0 24px 50px rgba(0,0,0,.5)', animation: 'wfPageIn .35s ease-out both, wfShake .25s .3s ease-out' }}>
          <PageArt />
          <div style={{ position: 'absolute', top: 10, left: 16, right: 14, display: 'flex', justifyContent: 'space-between', fontSize: 9, fontWeight: 700, letterSpacing: '0.14em', color: '#8C7F5E' }}>
            <span>NEW ENTRY</span><span>#{n}</span>
          </div>
          {/* Ink burst under the stamp */}
          <div style={{ position: 'absolute', left: '50%', top: '46%', width: 220, height: 220, margin: '-110px 0 0 -110px', borderRadius: '50%', background: 'radial-gradient(circle, #8C3A2B55, transparent 65%)', animation: 'wfInk .7s .22s ease-out both' }} />
          <div style={{ position: 'absolute', left: '50%', top: '46%', transform: 'translate(-50%,-50%)' }}>
            <div style={{ animation: 'wfSlam .6s cubic-bezier(.2,.9,.3,1.1) both' }}>
              <Stamp code={code} date={s.visitedAt?.[code] ?? Date.now()} size={190} />
            </div>
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 14, textAlign: 'center' }}>
            <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 800, color: '#3B2F1E' }}>{countryName(code)}</div>
            <div style={{ fontSize: 12, color: '#6B6046' }}>Country #{n} · added to your passport</div>
          </div>
        </div>
      </div>
      {phase === 'slam' && onOpenPassport && (
        <button onClick={e => { e.stopPropagation(); setCode(null); onOpenPassport(); }} style={{ position: 'absolute', bottom: 120, left: '50%', transform: 'translateX(-50%)', height: 42, padding: '0 20px', borderRadius: 999, border: 0, background: t.accent, color: t.accentInk, fontWeight: 700, cursor: 'pointer', boxShadow: `0 0 20px ${t.accent}99` }}>
          See my passport
        </button>
      )}
    </div>
  );
}
