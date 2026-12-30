import { useState } from 'react';
import { useStore, themeOf, countryName, continentOf, emptyTrip, tripsOf, SERIF, type Theme, type Trip } from '../lib/store';
import { api } from '../lib/backend';
import { feedback } from '../lib/feedback';

const fmtMonth = (m: string) => {
  if (!m) return '';
  const [y, mo] = m.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' }).format(new Date(y, mo - 1, 1));
};
/** One-line summary for lists: latest visit, plus a visit count when there are several. */
export const tripSummary = (trips?: Trip[] | Trip) => {
  const list = Array.isArray(trips) ? trips : trips ? [trips] : [];
  if (!list.length) return '';
  const tr = list[0];
  const base = [fmtMonth(tr.month), tr.cities.slice(0, 3).join(', ')].filter(Boolean).join(' · ');
  return list.length > 1 ? `${list.length} visits · ${base}` : base;
};
export const bestRating = (trips?: Trip[]) => Math.max(0, ...(trips ?? []).map(x => x.rating));

export function Stars({ value, onChange, size = 22, t }: { value: number; onChange?: (n: number) => void; size?: number; t: Theme }) {
  return (
    <div style={{ display: 'flex', gap: 4 }} role={onChange ? 'radiogroup' : 'img'} aria-label={`${value} of 5 stars`}>
      {[1, 2, 3, 4, 5].map(n => {
        const on = n <= value;
        const star = (
          <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
            <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill={on ? '#FFC93C' : 'none'} stroke={on ? '#FFC93C' : t.muted} strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        );
        return onChange
          ? <button key={n} role="radio" aria-checked={n === value} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => { feedback('tap'); onChange(n === value ? 0 : n); }} style={{ border: 0, background: 'none', padding: 2, cursor: 'pointer', display: 'grid' }}>{star}</button>
          : <span key={n} style={{ display: 'grid' }}>{star}</span>;
      })}
    </div>
  );
}

/** Full-screen country trips: list of visits, open one to view or edit. */
export function TripSheet({ code, onClose }: { code: string; onClose: () => void }) {
  const s = useStore(); const t = themeOf(s.theme);
  const trips = tripsOf(s, code);
  // null = list view; -1 = new trip; >=0 = that trip
  const [open, setOpen] = useState<number | null>(trips.length === 0 ? -1 : trips.length === 1 ? 0 : null);
  const [undo, setUndo] = useState<{ trip: Trip } | null>(null);
  const visited = s.visited.includes(code);
  const nights = trips.reduce((n, x) => n + (x.nights ?? 0), 0);

  const del = async (i: number) => {
    const tr = trips[i]; await api.places.deleteTrip(code, i);
    setUndo({ trip: tr }); setOpen(null); feedback('tap');
  };

  return (
    <div className="wf-screen" style={{ position: 'absolute', inset: 0, zIndex: 40, background: t.bg, display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 16px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button onClick={() => (open != null && trips.length > 1 ? setOpen(null) : onClose())} aria-label="Back" style={backBtn(t)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="wf-title" style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{countryName(code)}</div>
          <div style={{ fontSize: 12, color: t.muted }}>
            {continentOf(code) ?? 'World'} · {trips.length ? `${trips.length} ${trips.length === 1 ? 'visit' : 'visits'}${nights ? ` · ${nights} nights total` : ''}` : visited ? 'Traveled' : 'Not marked yet'}
          </div>
        </div>
      </div>

      {open == null ? (
        <>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {trips.slice(0, 5).map((tr, i) => (
              <button key={i} onClick={() => setOpen(i)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, border: `1px solid ${t.line}`, background: t.surface, cursor: 'pointer', textAlign: 'left', font: 'inherit' }}>
                <span style={{ width: 44, textAlign: 'center', flexShrink: 0 }}>
                  <span style={{ display: 'block', fontFamily: SERIF, fontSize: 18, fontWeight: 800, color: t.visited }}>{tr.month ? tr.month.slice(0, 4) : '—'}</span>
                  <span style={{ display: 'block', fontSize: 11, color: t.muted }}>{tr.month ? new Intl.DateTimeFormat('en', { month: 'short' }).format(new Date(Number(tr.month.slice(0, 4)), Number(tr.month.slice(5)) - 1, 1)) : 'No date'}</span>
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: t.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tr.cities.join(', ') || 'No cities added'}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 3 }}>
                    {tr.rating > 0 && <Stars value={tr.rating} size={12} t={t} />}
                    {tr.nights != null && <span style={{ fontSize: 12, color: t.muted }}>{tr.nights} {tr.nights === 1 ? 'night' : 'nights'}</span>}
                  </span>
                </span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg>
              </button>
            ))}
            {trips.length > 5 && <div style={{ fontSize: 12, color: t.muted, textAlign: 'center' }}>Showing the 5 most recent of {trips.length} visits</div>}
          </div>
          <div style={{ minHeight: 22, fontSize: 13, color: t.ink, textAlign: 'center' }}>
            {undo && <>Visit deleted.{' '}<button onClick={() => { void api.places.saveTripAt(code, null, undo.trip); setUndo(null); }} style={{ border: 0, background: 'none', color: t.visited, fontWeight: 700, cursor: 'pointer', padding: 0 }}>Undo</button></>}
          </div>
          <button className="wf-glow" onClick={() => { setUndo(null); setOpen(-1); }} style={primary(t)}>Add another visit</button>
        </>
      ) : (
        <TripEditor key={open} t={t} code={code} index={open === -1 ? null : open} trip={open === -1 ? undefined : trips[open]} visited={visited}
          onSaved={i => setOpen(i)} onCancel={() => setOpen(trips.length > 1 || open === -1 && trips.length ? null : trips.length === 1 ? 0 : -1)}
          onDelete={open >= 0 ? () => { void del(open); } : undefined} onCloseAll={onClose} />
      )}
    </div>
  );
}

function TripEditor({ t, code, index, trip, visited, onSaved, onCancel, onDelete, onCloseAll }: {
  t: Theme; code: string; index: number | null; trip?: Trip; visited: boolean;
  onSaved: (i: number) => void; onCancel: () => void; onDelete?: () => void; onCloseAll: () => void;
}) {
  const [edit, setEdit] = useState(!trip);
  const [draft, setDraft] = useState<Trip>(trip ?? emptyTrip());
  const [city, setCity] = useState('');
  const [flash, setFlash] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const cur = edit ? draft : trip ?? draft;
  const thisMonth = new Date().toISOString().slice(0, 7);
  const field: React.CSSProperties = { height: 40, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 12px', fontSize: 14, width: '100%', boxSizing: 'border-box' };
  const lbl: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted };

  const addCity = () => {
    const c = city.trim(); if (!c) return;
    if (draft.cities.some(x => x.toLowerCase() === c.toLowerCase()) || draft.cities.length >= 8) { setCity(''); return; }
    setDraft(d => ({ ...d, cities: [...d.cities, c] })); setCity('');
  };
  const save = async () => {
    const pending = city.trim();
    const d = pending && !draft.cities.includes(pending) ? { ...draft, cities: [...draft.cities, pending] } : draft;
    if (!visited) await api.places.add(code, 'visited');
    const at = await api.places.saveTripAt(code, index, d);
    feedback('success');
    setCity(''); setEdit(false); setFlash('Visit saved'); setTimeout(() => setFlash(''), 1800);
    onSaved(at);
  };

  if (!edit) return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="wf-glow" style={{ borderRadius: 18, padding: 16, background: t.surface, border: `1px solid ${t.line}`, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
        <Info t={t} n={cur.month ? fmtMonth(cur.month) : '—'} l="When" />
        <Info t={t} n={cur.nights != null ? String(cur.nights) : '—'} l={cur.nights === 1 ? 'night' : 'nights'} />
        <div><Stars value={cur.rating} size={16} t={t} /><div style={{ fontSize: 12, color: t.muted, marginTop: 6 }}>Rating</div></div>
      </div>
      <div>
        <div style={{ fontSize: 12, color: t.muted, marginBottom: 6 }}>Cities</div>
        {cur.cities.length === 0 ? <div style={{ fontSize: 14, color: t.muted }}>No cities added</div> : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {cur.cities.map(c => <span key={c} style={{ fontSize: 14, padding: '6px 12px', borderRadius: 999, background: t.visited, color: t.bg, fontWeight: 700 }}>{c}</span>)}
          </div>
        )}
      </div>
      <div style={{ flex: 1, minHeight: 0, borderRadius: 16, padding: 14, background: t.surface, border: `1px solid ${t.line}`, overflow: 'hidden' }}>
        <div style={{ fontSize: 12, color: t.muted, marginBottom: 6 }}>Notes</div>
        <div style={{ fontSize: 15, color: cur.notes ? t.ink : t.muted, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{cur.notes || 'No notes yet'}</div>
      </div>
      <div style={{ minHeight: 18, textAlign: 'center', fontSize: 13, color: t.visited, fontWeight: 700 }}>{flash}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        {onDelete && (confirmDel
          ? <button onClick={onDelete} style={{ flex: 1, height: 46, borderRadius: 14, border: 0, background: t.danger, color: t.dark ? '#1A0505' : '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>Delete visit</button>
          : <button onClick={() => setConfirmDel(true)} style={{ flex: 1, height: 46, borderRadius: 14, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontWeight: 600, cursor: 'pointer' }}>Delete</button>)}
        <button className="wf-glow" onClick={() => { setDraft(trip ?? emptyTrip()); setEdit(true); }} style={{ ...primary(t), flex: 2 }}>Edit visit</button>
      </div>
      <button onClick={onCloseAll} style={{ border: 0, background: 'none', color: t.muted, fontSize: 13, cursor: 'pointer' }}>Done</button>
    </div>
  );

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 10 }}>
        <label style={lbl}>Month of visit
          <input type="month" max={thisMonth} value={draft.month} onChange={e => setDraft(d => ({ ...d, month: e.target.value }))} style={field} />
        </label>
        <label style={lbl}>Nights
          <input type="number" min={0} max={365} inputMode="numeric" value={draft.nights ?? ''} onChange={e => setDraft(d => ({ ...d, nights: e.target.value === '' ? null : Number(e.target.value) }))} style={field} />
        </label>
      </div>
      <div>
        <div style={{ fontSize: 12, color: t.muted, marginBottom: 4 }}>Rating</div>
        <Stars value={draft.rating} onChange={n => setDraft(d => ({ ...d, rating: n }))} size={30} t={t} />
      </div>
      <div>
        <div style={{ display: 'flex', gap: 8 }}>
          <label style={{ ...lbl, flex: 1 }}>Add a city
            <input value={city} onChange={e => setCity(e.target.value)} onKeyDown={e => e.key === 'Enter' && addCity()} maxLength={40} style={field} />
          </label>
          <button onClick={addCity} disabled={!city.trim() || draft.cities.length >= 8} style={{ alignSelf: 'flex-end', height: 40, padding: '0 14px', borderRadius: 10, border: 0, background: t.accent, color: t.accentInk, fontWeight: 700, cursor: 'pointer', opacity: city.trim() ? 1 : 0.5 }}>Add</button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, minHeight: 30 }}>
          {draft.cities.map(c => (
            <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '5px 6px 5px 11px', borderRadius: 999, border: `1px solid ${t.visited}`, color: t.ink }}>
              {c}
              <button aria-label={`Remove ${c}`} onClick={() => setDraft(d => ({ ...d, cities: d.cities.filter(x => x !== c) }))} style={{ border: 0, background: 'none', color: t.muted, cursor: 'pointer', padding: 0, fontSize: 15, lineHeight: 1 }}>×</button>
            </span>
          ))}
          {draft.cities.length === 0 && <span style={{ fontSize: 12, color: t.muted, alignSelf: 'center' }}>Up to 8 cities</span>}
        </div>
      </div>
      <label style={{ ...lbl, flex: 1, minHeight: 0 }}>Notes
        <textarea value={draft.notes} onChange={e => setDraft(d => ({ ...d, notes: e.target.value.slice(0, 280) }))} style={{ ...field, height: 'auto', flex: 1, minHeight: 70, padding: 12, resize: 'none', lineHeight: 1.45 }} />
        <span style={{ alignSelf: 'flex-end' }}>{draft.notes.length}/280</span>
      </label>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => (trip ? (setDraft(trip), setEdit(false)) : onCancel())} style={{ flex: 1, height: 46, borderRadius: 14, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
        <button className="wf-glow" onClick={() => { void save(); }} style={{ ...primary(t), flex: 2 }}>{!visited ? 'Mark traveled and save' : trip ? 'Save visit' : 'Add visit'}</button>
      </div>
    </div>
  );
}

const Info = ({ t, n, l }: { t: Theme; n: string; l: string }) => (
  <div style={{ minWidth: 0 }}><div style={{ fontFamily: SERIF, fontSize: 18, fontWeight: 800, color: t.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n}</div><div style={{ fontSize: 12, color: t.muted, marginTop: 2 }}>{l}</div></div>
);
const backBtn = (t: Theme): React.CSSProperties => ({ width: 34, height: 34, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center', flexShrink: 0 });
const primary = (t: Theme): React.CSSProperties => ({ height: 46, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 15, fontWeight: 700, cursor: 'pointer' });
