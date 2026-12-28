import { useMemo, useState } from 'react';
import { useStore, themeOf, continentOf, countryName, fmtDistK, SERIF, type Theme } from '../lib/store';
import { centerOf, km } from './games/geo';
import { Seg } from './PlacesView';

const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America'];
const COUNT_IN = { Africa: 54, Asia: 48, Europe: 44, 'North America': 23, Oceania: 14, 'South America': 12 } as Record<string, number>;

export function useTravelStats() {
  const s = useStore();
  return useMemo(() => {
    const byCont: Record<string, number> = Object.fromEntries(CONTINENTS.map(c => [c, 0]));
    s.visited.forEach(c => { const k = continentOf(c); if (k && k in byCont) byCont[k]++; });
    const ordered = [...s.visited].sort((a, b) => (s.visitedAt?.[a] ?? 0) - (s.visitedAt?.[b] ?? 0));
    const pts = ordered.map(c => centerOf(c)).filter(p => p.area > 0);
    let dist = 0; for (let i = 1; i < pts.length; i++) dist += km(pts[i - 1], pts[i]);
    const home = pts[0];
    const far = home ? ordered.map(c => ({ c, d: km(home, centerOf(c)) })).sort((a, b) => b.d - a.d)[0] : undefined;
    const years: Record<number, string[]> = {};
    ordered.forEach(c => { const ts = s.visitedAt?.[c]; if (ts) { const y = new Date(ts).getFullYear(); (years[y] ??= []).push(c); } });
    const top = Object.entries(byCont).sort((a, b) => b[1] - a[1])[0];
    return { byCont, dist, far, years, top, ordered };
  }, [s.visited, s.visitedAt]);
}

export function StatsView() {
  const s = useStore(); const t = themeOf(s.theme);
  const st = useTravelStats();
  const [tab, setTab] = useState<'stats' | 'recap'>('stats');
  const yearsList = Object.keys(st.years).map(Number).sort((a, b) => b - a);
  const [year, setYear] = useState<number>(yearsList[0] ?? new Date().getFullYear());
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 12px' }}>
      <Seg<'stats' | 'recap'> t={t} value={tab} onChange={setTab} items={[['stats', 'Travel stats'], ['recap', 'Year in review']]} />
      {tab === 'stats' ? <StatsPanel t={t} st={st} /> : <Recap t={t} st={st} year={year} setYear={setYear} years={yearsList} name={s.user?.name ?? 'You'} />}
    </div>
  );
}

function StatsPanel({ t, st }: { t: Theme; st: ReturnType<typeof useTravelStats> }) {
  const u = useStore().settings?.units ?? 'km';
  const yrs = Object.keys(st.years).map(Number).sort((a, b) => a - b).slice(-7);
  const maxY = Math.max(1, ...yrs.map(y => st.years[y].length));
  return <>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
      <Kpi t={t} n={fmtDistK(st.dist, u)} l={`${u} between trips`} />
      <Kpi t={t} n={st.top?.[1] ? st.top[0].replace('North ', 'N. ').replace('South ', 'S. ') : '—'} l="Top continent" small />
      <Kpi t={t} n={st.far ? fmtDistK(st.far.d, u) : '—'} l={st.far ? `${u} to ${countryName(st.far.c)}` : 'Farthest trip'} />
    </div>
    <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 16, padding: 12 }}>
      <div style={{ fontSize: 12, color: t.muted, marginBottom: 8 }}>By continent</div>
      {CONTINENTS.map(c => {
        const n = st.byCont[c]; const pct = n / COUNT_IN[c];
        return (
          <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '5px 0' }}>
            <span style={{ width: 92, fontSize: 12, color: t.ink }}>{c}</span>
            <div style={{ flex: 1, height: 8, borderRadius: 4, background: t.line, overflow: 'hidden' }}>
              <div style={{ width: `${Math.max(n ? 3 : 0, pct * 100)}%`, height: '100%', background: t.visited, boxShadow: `0 0 6px ${t.visited}` }} />
            </div>
            <span style={{ width: 44, textAlign: 'right', fontSize: 12, color: t.muted, fontVariantNumeric: 'tabular-nums' }}>{n}/{COUNT_IN[c]}</span>
          </div>
        );
      })}
    </div>
    <div style={{ flex: 1, minHeight: 0, background: t.surface, border: `1px solid ${t.line}`, borderRadius: 16, padding: 12, display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontSize: 12, color: t.muted }}>New countries by year</div>
      {yrs.length === 0 ? <div style={{ flex: 1, display: 'grid', placeItems: 'center', fontSize: 13, color: t.muted }}>Log a trip to see your years.</div> : (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'flex-end', gap: 8, paddingTop: 10 }}>
          {yrs.map(y => (
            <div key={y} style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: 12, color: t.ink, fontWeight: 700 }}>{st.years[y].length}</span>
              <div style={{ width: '100%', maxWidth: 34, height: `${(st.years[y].length / maxY) * 70}%`, minHeight: 6, borderRadius: 6, background: t.accent, boxShadow: `0 0 10px ${t.accent}88` }} />
              <span style={{ fontSize: 11, color: t.muted }}>{String(y).slice(2)}'</span>
            </div>
          ))}
        </div>
      )}
    </div>
    <div style={{ fontSize: 11, color: t.muted }}>Distance is estimated between country centers in the order you logged them. Change km/miles in Settings.</div>
  </>;
}

function Recap({ t, st, year, setYear, years, name }: { t: Theme; st: ReturnType<typeof useTravelStats>; year: number; setYear: (y: number) => void; years: number[]; name: string }) {
  const u = useStore().settings?.units ?? 'km';
  const list = st.years[year] ?? [];
  const conts = new Set(list.map(continentOf).filter(Boolean));
  const pts = list.map(c => centerOf(c));
  let d = 0; for (let i = 1; i < pts.length; i++) d += km(pts[i - 1], pts[i]);
  const [copied, setCopied] = useState(false);
  const text = `${name}'s ${year} in travel: ${list.length} new ${list.length === 1 ? 'country' : 'countries'} (${list.map(countryName).join(', ')}) across ${conts.size} ${conts.size === 1 ? 'continent' : 'continents'}. Tracked with Wayfarer.`;
  const share = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  };
  return <>
    <div style={{ display: 'flex', gap: 6, overflow: 'hidden' }}>
      {(years.length ? years : [year]).slice(0, 6).map(y => (
        <button key={y} onClick={() => setYear(y)} style={{ flex: 1, height: 34, borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer', border: `1.5px solid ${y === year ? t.accent : t.line}`, background: y === year ? t.accent : t.surface, color: y === year ? t.accentInk : t.ink }}>{y}</button>
      ))}
    </div>
    <div className="wf-glow" style={{ flex: 1, minHeight: 0, borderRadius: 24, padding: 20, background: t.surface, border: `1.5px solid ${t.accent}`, display: 'flex', flexDirection: 'column', gap: 12, position: 'relative', overflow: 'hidden' }}>
      <svg width="220" height="220" viewBox="0 0 100 100" style={{ position: 'absolute', right: -60, top: -60, opacity: 0.12 }} aria-hidden>
        <circle cx="50" cy="50" r="45" fill="none" stroke={t.visited} strokeWidth="3" /><ellipse cx="50" cy="50" rx="18" ry="45" fill="none" stroke={t.visited} strokeWidth="2" /><path d="M5 50h90" stroke={t.visited} strokeWidth="2" />
      </svg>
      <div style={{ fontSize: 13, color: t.muted }}>{name.split(' ')[0]}'s year in travel</div>
      <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 56, fontWeight: 700, lineHeight: 1 }}>{year}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
        <Big t={t} n={list.length} l={list.length === 1 ? 'new country' : 'new countries'} />
        <Big t={t} n={conts.size} l={conts.size === 1 ? 'continent' : 'continents'} />
        <Big t={t} n={fmtDistK(d, u)} l={u} />
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start', gap: 6 }}>
        {list.length === 0 ? <div style={{ fontSize: 14, color: t.muted }}>No new countries logged in {year}.</div>
          : list.slice(0, 12).map(c => <span key={c} style={{ fontSize: 13, padding: '5px 10px', borderRadius: 999, background: t.visited, color: t.bg, fontWeight: 700 }}>{countryName(c)}</span>)}
      </div>
      <div style={{ fontSize: 12, color: t.muted }}>Wayfarer · @{name.toLowerCase().split(' ')[0]}</div>
    </div>
    <button className="wf-glow" onClick={share} disabled={list.length === 0} style={{ height: 46, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 15, fontWeight: 700, cursor: 'pointer', opacity: list.length ? 1 : 0.5 }}>{copied ? 'Copied to clipboard' : 'Copy recap to share'}</button>
  </>;
}

const Kpi = ({ t, n, l, small }: { t: Theme; n: string; l: string; small?: boolean }) => (
  <div style={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 14, padding: '10px 8px', minWidth: 0 }}>
    <div style={{ fontFamily: SERIF, fontSize: small ? 15 : 22, fontWeight: 700, color: t.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minHeight: small ? 27 : undefined, lineHeight: small ? '27px' : undefined }}>{n}</div>
    <div style={{ fontSize: 11, color: t.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l}</div>
  </div>
);
const Big = ({ t, n, l }: { t: Theme; n: number | string; l: string }) => (
  <div><div style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 700, color: t.ink, fontVariantNumeric: 'tabular-nums' }}>{n}</div><div style={{ fontSize: 12, color: t.muted }}>{l}</div></div>
);
