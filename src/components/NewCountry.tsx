import { useEffect, useRef, useState } from 'react';
import { useStore, themeOf, countryName, continentOf, SERIF } from '../lib/store';
import { Confetti } from './Celebrations';
import { feedback } from '../lib/feedback';

/** When a new country is marked Traveled: confetti and a passport-stamp card. */
export function NewCountryCelebration() {
  const s = useStore(); const t = themeOf(s.theme);
  const prev = useRef<Set<string> | null>(null);
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    const now = new Set(s.visited);
    if (prev.current) {
      const added = s.visited.filter(c => !prev.current!.has(c));
      if (added.length === 1) { setCode(added[0]); feedback('badge'); } // one at a time; skip bulk changes like reset
    }
    prev.current = now;
  }, [s.visited]);

  useEffect(() => { if (!code) return; const id = setTimeout(() => setCode(null), 3200); return () => clearTimeout(id); }, [code]);
  if (!code) return null;
  const n = s.visited.length;
  const date = new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date()).toUpperCase();
  return (
    <div onClick={() => setCode(null)} style={{ position: 'absolute', inset: 0, zIndex: 58, display: 'grid', placeItems: 'center', background: 'rgba(0,0,0,.4)', cursor: 'pointer' }}>
      <style>{`@keyframes wfStamp{0%{transform:scale(2.4) rotate(-18deg);opacity:0}55%{transform:scale(.92) rotate(-8deg);opacity:1}75%{transform:scale(1.04) rotate(-9deg)}100%{transform:scale(1) rotate(-8deg)}}`}</style>
      <Confetti colors={[t.visited, t.wish, t.accent, '#FFD54A', '#FFFFFF']} />
      <div style={{ animation: 'wfStamp .55s cubic-bezier(.2,.9,.3,1.2) both', width: 240, height: 240, borderRadius: '50%', border: `5px double ${t.visited}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, background: `${t.surface}EE`, boxShadow: `0 0 40px ${t.visited}88`, textAlign: 'center', padding: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: t.visited, letterSpacing: '0.18em' }}>NEW COUNTRY</div>
        <div style={{ fontFamily: SERIF, fontSize: 26, fontWeight: 800, color: t.ink, lineHeight: 1.1 }}>{countryName(code)}</div>
        <div style={{ fontSize: 12, color: t.muted }}>{continentOf(code) ?? 'World'}</div>
        <div style={{ width: 120, borderTop: `2px dashed ${t.visited}`, margin: '6px 0' }} />
        <div style={{ fontSize: 13, fontWeight: 700, color: t.ink }}>Country #{n}</div>
        <div style={{ fontSize: 11, color: t.muted, fontFamily: 'ui-monospace, monospace' }}>{date}</div>
      </div>
    </div>
  );
}
