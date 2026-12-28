import { useState } from 'react';
import { useStore, themeOf, COUNTRIES, countryName, continentOf, SERIF, type Theme } from '../lib/store';
import { api } from '../lib/backend';
import { IconPlus, IconX, IconChevron } from './Icons';
import { TripSheet, Stars, tripSummary, bestRating } from './TripSheet';
import { LandmarksPanel } from './LandmarksPanel';

const PAGE = 5;

export function PlacesView() {
  const s = useStore(); const t = themeOf(s.theme);
  const [tab, setTab] = useState<'visited' | 'wish' | 'sights'>('visited');
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState('');
  const [undo, setUndo] = useState<{ code: string; list: 'visited' | 'wish' } | null>(null);
  const [trip, setTrip] = useState<string | null>(null);
  const lt: 'visited' | 'wish' = tab === 'sights' ? 'visited' : tab;
  const [sortMode, setSortMode] = useState<'continent' | 'az'>('continent');
  const CONT_ORDER = ['Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America', 'World'];
  const contRank = (c: string) => { const i = CONT_ORDER.indexOf(continentOf(c) ?? 'World'); return i < 0 ? 99 : i; };
  const byName = (a: string, b: string) => countryName(a).localeCompare(countryName(b));
  const base = [...(lt === 'visited' ? s.visited : s.wish)];
  const list = sortMode === 'continent'
    ? CONT_ORDER.flatMap(ct => base.filter(c => (CONT_ORDER.includes(continentOf(c) ?? '') ? continentOf(c) : 'World') === ct).sort(byName))
    : base.sort(byName);
  void contRank;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const p = Math.min(page, pages - 1);
  const shown = list;
  const [query, setQuery] = useState('');
  const options = COUNTRIES.filter(c => !list.includes(c.code));
  const q = query.trim().toLowerCase();
  const matches = q ? options.filter(c => c.name.toLowerCase().includes(q)).sort((a, b) => (a.name.toLowerCase().startsWith(q) ? 0 : 1) - (b.name.toLowerCase().startsWith(q) ? 0 : 1)).slice(0, 5) : [];

  const remove = (code: string) => {
    void api.places.remove(code, lt);
    setUndo({ code, list: lt });
  };
  const add = () => {
    if (!adding) return;
    void api.places.add(adding, lt);
    setAdding(''); setQuery(''); setPage(0);
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, padding: '0 16px', position: 'relative' }}>
      {trip && <TripSheet code={trip} onClose={() => setTrip(null)} />}
      <Seg<'visited' | 'wish' | 'sights'> t={t} value={tab} onChange={v => { setTab(v); setPage(0); setUndo(null); }} items={[['visited', 'Traveled'], ['wish', 'Wants to go'], ['sights', 'Landmarks']]} />
      {tab === 'sights' ? <LandmarksPanel /> : <>
      <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
        <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted, position: 'relative' }}>
          Add a country
          <input value={query} onChange={e => { setQuery(e.target.value); setAdding(''); }} placeholder="Search, e.g. Palestine" style={{ height: 38, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 10px', fontSize: 14 }} />
          {query && !adding && (
            <div style={{ position: 'absolute', top: 62, left: 0, right: 0, zIndex: 20, background: t.surface, border: `1px solid ${t.line}`, borderRadius: 10, overflow: 'hidden', boxShadow: '0 10px 24px rgba(0,0,0,.35)' }}>
              {matches.length === 0 && <div style={{ padding: 10, fontSize: 13, color: t.muted }}>No country matches "{query}"</div>}
              {matches.map(c => (
                <button key={c.code} onClick={() => { setAdding(c.code); setQuery(c.name); }} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', border: 0, borderTop: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontSize: 14, cursor: 'pointer' }}>{c.name}</button>
              ))}
            </div>
          )}
        </label>
        <button onClick={add} disabled={!adding} aria-label="Add" style={{ alignSelf: 'flex-end', width: 42, height: 38, borderRadius: 10, border: 0, background: t.accent, color: t.accentInk, opacity: adding ? 1 : 0.5, cursor: 'pointer', display: 'grid', placeItems: 'center' }}><IconPlus s={20} /></button>
      </div>
      <div className="wf-scroll" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ fontSize: 12, color: t.muted }}>Sort by</span>
          <div role="tablist" aria-label="Sort countries" style={{ display: 'flex', background: t.line, borderRadius: 10, padding: 2 }}>
            {([['continent', 'Continent'], ['az', 'A to Z']] as const).map(([v, l]) => (
              <button key={v} role="tab" aria-selected={sortMode === v} onClick={() => { setSortMode(v); setPage(0); }} style={{ border: 0, borderRadius: 8, padding: '4px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', background: sortMode === v ? t.surface : 'transparent', color: t.ink }}>{l}</button>
            ))}
          </div>
        </div>
        {shown.length === 0 && (
          <div style={{ flex: 1, display: 'grid', placeItems: 'center', color: t.muted, fontSize: 14, textAlign: 'center' }}>
            {tab === 'visited' ? 'No countries logged yet. Add your first trip above.' : 'Your wish list is empty. Add a dream destination above.'}
          </div>
        )}
        {shown.map((c, i) => {
          const cont = CONT_ORDER.includes(continentOf(c) ?? '') ? continentOf(c)! : 'World';
          const newGroup = sortMode === 'continent' && (i === 0 || (CONT_ORDER.includes(continentOf(shown[i - 1]) ?? '') ? continentOf(shown[i - 1]) : 'World') !== cont);
          const tr = lt === 'visited' ? s.trips?.[c] : undefined;
          const sub = tripSummary(tr) || (lt === 'visited' ? 'Tap to add trip details' : continentOf(c) ?? 'World');
          const stars = bestRating(tr);
          return (
          <div key={c}>
          {newGroup && <div style={{ fontSize: 11, fontWeight: 700, color: t.visited, padding: '4px 0 0' }}>{cont}</div>}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '7px 0', borderTop: i && !newGroup ? `1px solid ${t.line}` : 'none' }}>
            <button onClick={() => setTrip(c)} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, border: 0, background: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', font: 'inherit' }}>
              <span style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0, background: lt === 'visited' ? t.visited : t.wish, color: t.bg, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }}>{c.toUpperCase()}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontFamily: SERIF, fontSize: 16, color: t.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{countryName(c)}</span>
                  {stars > 0 && <Stars value={stars} size={11} t={t} />}
                </span>
                <span style={{ display: 'block', fontSize: 12, color: tr?.length ? t.muted : lt === 'visited' ? t.visited : t.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
              </span>
            </button>
            <button onClick={() => remove(c)} aria-label={`Remove ${countryName(c)}`} style={{ border: 0, background: 'transparent', color: t.muted, cursor: 'pointer', padding: 6 }}><IconX s={18} /></button>
          </div>
          </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', minHeight: 40 }}>
        {undo ? (
          <div style={{ fontSize: 13, color: t.ink }}>Removed {countryName(undo.code)}.{' '}
            <button onClick={() => { void api.places.add(undo.code, undo.list); setUndo(null); }} style={{ border: 0, background: 'none', color: t.accent === '#1B2A41' ? '#8A6418' : t.accent, fontWeight: 700, cursor: 'pointer' }}>Undo</button>
          </div>
        ) : <span style={{ fontSize: 13, color: t.muted }}>{list.length} {lt === 'visited' ? 'traveled' : 'on the list'}</span>}
      </div>
      </>}
    </div>
  );
}
const pg = (t: Theme, dis: boolean): React.CSSProperties => ({ width: 30, height: 30, borderRadius: 8, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, opacity: dis ? 0.4 : 1, cursor: 'pointer', display: 'grid', placeItems: 'center' });

export function Seg<T extends string>({ t, value, onChange, items }: { t: Theme; value: T; onChange: (v: T) => void; items?: [T, string][] }) {
  const its = items ?? ([['visited', 'Traveled'], ['wish', 'Wants to go']] as [T, string][]);
  return (
    <div style={{ display: 'flex', background: t.line, borderRadius: 12, padding: 3 }}>
      {its.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} style={{ flex: 1, border: 0, borderRadius: 9, padding: '8px 0', fontSize: 14, fontWeight: 600, cursor: 'pointer', background: value === v ? t.surface : 'transparent', color: t.ink }}>{l}</button>
      ))}
    </div>
  );
}
