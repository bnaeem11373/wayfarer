/** Before the replay: name the video, and sort, drag, leave out or add stops. */
import type * as ReactTypes from 'react';
import type { AppTheme } from './palettes';
import { plain, type City } from './search';
import { inOrder, monthName, samePlace, type Place, type Visit } from './trips';

export interface Plan {
  /** Ids in the chosen order, and those left out. */
  order: string[];
  off: string[];
  /** Countries flown to once more. */
  extra: { id: string; key: string }[];
  /** Per trip: its own cities the plane skips, and places it lands in as well. */
  places: Record<string, { off: string[]; add: Place[] }>;
  /** Take off from home, and fly home between trips. */
  home: boolean;
  back: boolean;
  /** Home for the replay, when it is not the one in the profile. */
  homeAt: Place | null;
  /** Show the month of each trip in the video. */
  dates: boolean;
  title: string;
}

/** `anywhere` keeps added stops in countries you have not been to. Only the owner of the app can add those. */
export const allVisits = (visits: Visit[], plan: Plan, home: Place | null, anywhere = false): Visit[] => [
  ...visits,
  ...plan.extra.filter((x) => anywhere || x.key === home?.key || visits.some((v) => v.key === x.key)).map((x) => ({ ...x, month: '', places: [], extra: true })),
].map((v) => {
  const own = plan.places[v.id];
  return own ? { ...v, places: [...v.places.filter((p) => !own.off.includes(p.city!)), ...own.add] } : v;
});
interface Props {
  t: AppTheme;
  visits: Visit[];
  plan: Plan;
  home: Place | null;
  /** Stops in any country, also where you have not been. */
  anywhere: boolean;
  countries: { code: string; name: string }[];
  states: [name: string, code: string, lon: number, lat: number, ...rest: unknown[]][];
  findCities(query: string): Promise<City[]>;
  nameOf(key: string): string;
  sound(name: string): void;
  headingFont: string;
  onChange(plan: Plan): void;
  onStart(): void;
  onClose(): void;
}
const ROW = 58;

export function makeRoutePlanner(React: typeof ReactTypes) {
  const { useEffect, useRef, useState } = React;
  return function RoutePlanner({ t, visits: own, plan, home, anywhere, countries, states, findCities, nameOf, sound, headingFont, onChange, onStart, onClose }: Props) {
    const box = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null);
    const [picking, setPicking] = useState<'stop' | 'home' | null>(null);
    /** The trip whose cities are open. */
    const [editing, setEditing] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [cities, setCities] = useState<City[]>([]);
    useEffect(() => {
      let old = false;
      findCities(query).then((hits) => { if (!old) setCities(hits); }).catch(() => { if (!old) setCities([]); });
      return () => { old = true; };
    }, [query]);
    const [fresh, setFresh] = useState('');
    const visits = allVisits(own, plan, home, anywhere);
    const rows = inOrder(visits, plan.order), ids = rows.map((v) => v.id);
    const [drag, setDrag] = useState<{ id: string; grab: number; top: number } | null>(null);
    const hand = useRef({ y: 0, ids, drag });
    hand.current.ids = ids; hand.current.drag = drag;
    const off = new Set(plan.off), flying = rows.filter((v) => !off.has(v.id)).length;
    const setOrder = (order: string[]) => onChange({ ...plan, order });
    const move = (id: string, to: number) => {
      const now = hand.current.ids, at = now.indexOf(id), next = Math.max(0, Math.min(now.length - 1, to));
      if (at === next) return;
      const order = now.filter((x) => x !== id);
      order.splice(next, 0, id);
      hand.current.ids = order;
      setOrder(order);
    };
    const follow = () => {
      const { drag: d, y } = hand.current;
      if (!d || !list.current) return;
      const top = Math.max(0, Math.min((ids.length - 1) * ROW, y - list.current.getBoundingClientRect().top - d.grab));
      setDrag((was) => (was && was.top !== top ? { ...was, top } : was));
      move(d.id, Math.round(top / ROW));
    };
    // Near the top or bottom the list scrolls along with your finger.
    useEffect(() => {
      if (!drag) return;
      const timer = setInterval(() => {
        const el = box.current!, r = el.getBoundingClientRect(), y = hand.current.y;
        const by = y < r.top + 28 ? -8 : y > r.bottom - 28 ? 8 : 0, before = el.scrollTop;
        if (by) { el.scrollTop += by; if (el.scrollTop !== before) follow(); }
      }, 16);
      return () => clearInterval(timer);
    }, [drag?.id]);

    // A new stop joins at the end, in view and marked for a moment.
    useEffect(() => {
      if (!fresh) return;
      box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' });
      const timer = setTimeout(() => setFresh(''), 1800);
      return () => clearTimeout(timer);
    }, [fresh]);
    const addStop = ({ key, ...rest }: Place) => {
      const n = Math.max(0, ...plan.extra.map((x) => Number(x.id.split('|')[1]) || 0)) + 1, id = `+${key}|${n}`;
      const places = rest.city ? { ...plan.places, [id]: { off: [], add: [{ key, ...rest }] } } : plan.places;
      onChange({ ...plan, extra: [...plan.extra, { id, key }], order: [...ids, id], places });
      setFresh(id);
    };
    const removeStop = (id: string) => {
      const { [id]: _, ...places } = plan.places;
      onChange({ ...plan, extra: plan.extra.filter((x) => x.id !== id), order: ids.filter((x) => x !== id), off: plan.off.filter((x) => x !== id), places });
    };
    const edited = rows.find((v) => v.id === editing), mine = own.find((v) => v.id === editing)?.places ?? [];
    const change = plan.places[editing ?? ''] ?? { off: [], add: [] };
    const setChange = (next: Partial<typeof change>) => onChange({ ...plan, places: { ...plan.places, [editing!]: { ...change, ...next } } });

    /** Sorts your trips. An added stop stays right behind the trip it follows. */
    const sorted = (list: Visit[]) => {
      const order = list.map((v) => v.id);
      ids.forEach((id, i) => { if (!order.includes(id)) order.splice(i ? order.indexOf(ids[i - 1]) + 1 : 0, 0, id); });
      return order;
    };
    const sorts: [string, string[]][] = [
      ['Oldest first', sorted(own)],
      ['Newest first', sorted([...own].reverse())],
      ['A to Z', sorted([...own].sort((a, b) => nameOf(a.key).localeCompare(nameOf(b.key)) || a.month.localeCompare(b.month)))],
    ];
    /** What the search offers: countries, US states and cities. A stop is somewhere you have been, a trip stays in its country. */
    const allowed = (key: string) => (edited ? key === edited.key : anywhere || picking === 'home' || key === home?.key || own.some((v) => v.key === key));
    const q = plain(query), choices: { place: Place; name: string; note: string }[] = [];
    const offer = (place: Place, note: string) => { if (allowed(place.key) && !choices.some((c) => samePlace(c.place, place))) choices.push({ place, name: place.city ?? nameOf(place.key), note }); };
    if (home && !edited && plain(home.city ?? nameOf(home.key)).includes(q)) offer(home, 'Home');
    if (!edited) countries.filter((c) => plain(c.name).includes(q)).sort((a, b) => Number(plain(b.name).startsWith(q)) - Number(plain(a.name).startsWith(q)) || a.name.localeCompare(b.name)).slice(0, q ? 6 : 300).forEach((c) => offer({ key: c.code }, ''));
    if (q || edited) states.filter((s) => s[1] !== 'DC' && (plain(s[0]).startsWith(q) || s[1].toLowerCase() === q)).sort((a, b) => a[0].localeCompare(b[0])).slice(0, q ? 4 : 60).forEach(([city, , lon, lat]) => offer({ key: 'us', city, lon, lat }, q ? 'US state' : ''));
    if (q) cities.filter((c) => allowed(c.key) && c.plain.startsWith(q)).slice(0, 14).forEach((c) => offer({ key: c.key, city: c.name, lon: c.lon, lat: c.lat }, edited ? c.state ?? '' : `${c.state ? `${c.state}, ` : ''}${nameOf(c.key)}`));
    // New York is a state and a city. The city is what most people mean. Brazil is also a town in Indiana: there it is the country.
    const fits = (c: (typeof choices)[number]) => (!c.place.city && plain(c.name) === q ? 2 : Number(!!c.place.city && c.note !== 'US state' && [q, `${q}city`].includes(plain(c.name))));
    if (q) choices.sort((a, b) => fits(b) - fits(a));
    const shut = () => { setPicking(null); setEditing(null); setQuery(''); };
    const choose = (place: Place) => {
      sound('tap');
      if (edited) { if (!edited.places.some((p) => samePlace(p, place))) setChange({ add: [...change.add, place] }); setQuery(''); return; }
      picking === 'home' ? onChange({ ...plan, homeAt: place }) : addStop(place);
      shut();
    };
    const sheet = edited ? [nameOf(edited.key), 'Where the plane lands. Only for the replay.', 'Places in this trip']
      : picking === 'home' ? ['Choose your home', 'Only for the replay. Your profile stays the same.', 'Choose your home']
      : ['Add a stop', anywhere ? 'Any country, state or city in the world.' : 'Any country, state or city in the places you have been.', 'Add a stop'];
    const chip = (on: boolean): ReactTypes.CSSProperties => ({ height: 34, padding: '0 12px', borderRadius: 999, border: `1px solid ${on ? t.accent : t.line}`, background: on ? t.accent : t.surface, color: on ? t.accentInk : t.ink, fontSize: 13, fontWeight: 600, cursor: 'pointer', flexShrink: 0 });
    const tick = (on: boolean) => (
      <span style={{ width: 24, height: 24, borderRadius: 8, border: `2px solid ${on ? t.visited : t.muted}`, background: on ? t.visited : 'transparent', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        {on && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={t.bg} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
      </span>
    );
    const text: ReactTypes.CSSProperties = { border: 0, background: 'none', padding: '8px 0', color: t.visited, fontSize: 13, fontWeight: 700, cursor: 'pointer', flexShrink: 0 };
    const line: ReactTypes.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, width: '100%', minHeight: 47, padding: '10px 4px', border: 0, borderBottom: `1px solid ${t.line}`, background: 'none', color: t.ink, fontSize: 15, fontWeight: 600, cursor: 'pointer', textAlign: 'left' };
    const clip: ReactTypes.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
    return (
      <div role="dialog" aria-label="Your route" style={{ position: 'absolute', inset: 0, zIndex: 30, background: t.bg, display: 'flex', flexDirection: 'column', padding: '4px 16px 12px', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: headingFont, fontSize: 22, fontWeight: 800, color: t.ink }}>Your route</div>
            <div style={{ fontSize: 13, color: t.muted }}>The plane flies from top to bottom.</div>
          </div>
          <button onClick={onClose} aria-label="Close route" style={{ width: 40, height: 40, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 22, lineHeight: 1, cursor: 'pointer', flexShrink: 0 }}>×</button>
        </div>
        <div ref={box} className="wf-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, WebkitOverflowScrolling: 'touch' } as ReactTypes.CSSProperties}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, height: 44, flexShrink: 0, padding: '0 12px', borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: t.muted, flexShrink: 0 }}>Video name</span>
            <input value={plan.title} onChange={(e) => onChange({ ...plan, title: e.target.value })} maxLength={40} placeholder="My travels" enterKeyHint="done" autoComplete="off" name="wf-replay-name"
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', background: 'transparent', color: t.ink, fontSize: 16, fontWeight: 600 }} />
          </label>
          <div style={{ borderRadius: 12, border: `1px solid ${t.line}`, padding: '4px 12px', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 36, fontSize: 14 }}>
              <span style={{ ...clip, flex: 1, color: t.muted }}>Home: <b style={{ color: t.ink }}>{home ? [home.city, nameOf(home.key)].filter(Boolean).join(', ') : 'not set'}</b></span>
              <button onClick={() => { sound('tap'); setQuery(''); setPicking('home'); }} aria-label="Change home" style={text}>{home ? 'Change' : 'Choose'}</button>
            </div>
            {([['home', 'Take off from home'], ['back', 'Fly home between trips'], ['dates', 'Show dates in the video']] as const).filter(([name]) => home || name === 'dates').map(([name, label]) => (
              <button key={name} role="checkbox" aria-checked={plan[name]} onClick={() => { sound('tap'); onChange({ ...plan, [name]: !plan[name] }); }}
                style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', height: 40, padding: 0, border: 0, borderTop: `1px solid ${t.line}`, background: 'none', color: t.ink, fontSize: 14, fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
                {tick(plan[name])}{label}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            {sorts.map(([label, order]) => {
              const on = order.join() === ids.join();
              return <button key={label} aria-pressed={on} onClick={() => { sound('tap'); setOrder(order); }} style={chip(on)}>{label}</button>;
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexShrink: 0 }}>
            <span style={{ flex: 1, fontSize: 13, color: t.muted }}>{flying} of {rows.length} selected</span>
            <button disabled={flying === rows.length} onClick={() => { sound('tap'); onChange({ ...plan, off: [] }); }} style={{ ...text, opacity: flying === rows.length ? 0.45 : 1 }}>Select all</button>
            <button disabled={!flying} onClick={() => { sound('tap'); onChange({ ...plan, off: ids }); }} style={{ ...text, opacity: flying ? 1 : 0.45 }}>Deselect all</button>
          </div>
          <div ref={list} role="list" style={{ position: 'relative', height: rows.length * ROW, flexShrink: 0 }}>
            {/* Drawn in a fixed order, so a row that moves glides to its new place. */}
            {visits.map((v) => {
              const i = ids.indexOf(v.id), on = !off.has(v.id), held = drag?.id === v.id, name = nameOf(v.key);
              const place = rows.slice(0, i + 1).filter((r) => !off.has(r.id)).length;
              return (
                <div key={v.id} role="listitem" style={{
                  position: 'absolute', left: 0, right: 2, height: ROW - 8, top: 0, transform: `translateY(${held ? drag.top : i * ROW}px) scale(${held ? 1.02 : 1})`, transition: held ? 'none' : 'transform 180ms ease-out', zIndex: held ? 2 : 1,
                  display: 'flex', alignItems: 'center', gap: 10, paddingLeft: 12, borderRadius: 12, background: t.surface, border: `1px solid ${held || fresh === v.id ? t.accent : t.line}`, boxShadow: held ? '0 12px 26px rgba(0,0,0,.4)' : 'none',
                }}>
                  <button role="checkbox" aria-checked={on} aria-label={`${name} in the replay`} onClick={() => { sound('tap'); onChange({ ...plan, off: on ? [...plan.off, v.id] : plan.off.filter((x) => x !== v.id) }); }}
                    style={{ border: 0, background: 'none', padding: '8px 2px', cursor: 'pointer', display: 'grid' }}>{tick(on)}</button>
                  <button aria-label={`Choose cities in ${name}`} onClick={() => { sound('tap'); setQuery(''); setEditing(v.id); }} style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', padding: 0, border: 0, background: 'none', textAlign: 'left', cursor: 'pointer' }}>
                    <span style={{ ...clip, display: 'block', fontSize: 15, fontWeight: 700, color: on ? t.ink : t.muted, textDecoration: on ? 'none' : 'line-through' }}>{name}</span>
                    <span style={{ ...clip, display: 'block', fontSize: 12, color: t.muted }}>
                      {v.extra ? 'Added' : monthName(v.month) || 'No date'} · <span style={{ color: t.visited, fontWeight: 600 }}>{v.places.map((p) => p.city).join(', ') || (v.key === home?.key ? 'Home' : 'Choose a city')}</span>
                    </span>
                  </button>
                  <span style={{ fontSize: 13, fontWeight: 700, color: t.muted, fontVariantNumeric: 'tabular-nums' }}>{on ? place : ''}</span>
                  {v.extra && <button aria-label={`Remove added stop ${name}`} onClick={() => { sound('tap'); removeStop(v.id); }} style={{ alignSelf: 'stretch', width: 34, marginRight: -8, border: 0, background: 'none', color: t.muted, fontSize: 22, lineHeight: 1, cursor: 'pointer', padding: 0 }}>×</button>}
                  <button aria-label={`Move ${name}. Place ${i + 1} of ${ids.length}. Use the arrow keys.`}
                    onPointerDown={(e) => {
                      e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId);
                      hand.current.y = e.clientY; sound('tap');
                      setDrag({ id: v.id, grab: e.clientY - list.current!.getBoundingClientRect().top - i * ROW, top: i * ROW });
                    }}
                    onPointerMove={(e) => { hand.current.y = e.clientY; if (held) follow(); }}
                    onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}
                    onKeyDown={(e) => { const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (by) { e.preventDefault(); move(v.id, i + by); e.currentTarget.scrollIntoView({ block: 'nearest' }); } }}
                    style={{ alignSelf: 'stretch', width: 48, border: 0, background: 'none', color: t.muted, cursor: held ? 'grabbing' : 'grab', touchAction: 'none', display: 'grid', placeItems: 'center' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
          <button onClick={() => { sound('tap'); setQuery(''); setPicking('stop'); }} style={{ height: 48, padding: '0 16px', borderRadius: 14, border: `1px solid ${t.accent}`, background: t.surface, color: t.ink, fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>+ Add stop</button>
          <button disabled={!flying} onClick={onStart} className="wf-glow" style={{ flex: 1, height: 48, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 16, fontWeight: 700, cursor: 'pointer', opacity: flying ? 1 : 0.5 }}>
            {flying ? 'Start replay' : 'Select a trip first'}
          </button>
        </div>
        {(picking || edited) && (
          <div role="dialog" aria-label={sheet[2]} style={{ position: 'absolute', inset: 0, zIndex: 5, background: t.bg, display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 16px 12px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ ...clip, fontFamily: headingFont, fontSize: 22, fontWeight: 800, color: t.ink }}>{sheet[0]}</div>
                <div style={{ fontSize: 13, color: t.muted }}>{sheet[1]}</div>
              </div>
              <button onClick={shut} aria-label="Back to route" style={{ width: 40, height: 40, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 22, lineHeight: 1, cursor: 'pointer', flexShrink: 0 }}>×</button>
            </div>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={edited ? (edited.key === 'us' ? 'Add a city or state' : 'Add a city') : 'Find a country, state or city'} aria-label="Find a place" autoComplete="off" autoCorrect="off" spellCheck={false}
              style={{ height: 42, flexShrink: 0, padding: '0 12px', borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 16, outline: 'none' }} />
            <div className="wf-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
              {edited && !q && mine.map((p) => {
                const on = !change.off.includes(p.city!);
                return (
                  <button key={p.city} role="checkbox" aria-checked={on} onClick={() => { sound('tap'); setChange({ off: on ? [...change.off, p.city!] : change.off.filter((x) => x !== p.city) }); }} style={{ ...line, justifyContent: 'flex-start' }}>
                    {tick(on)}{p.city}
                  </button>
                );
              })}
              {edited && !q && change.add.map((p, i) => (
                <div key={i} style={{ ...line, cursor: 'default' }}>
                  <span>{p.city}</span>
                  <button aria-label={`Remove ${p.city}`} onClick={() => { sound('tap'); setChange({ add: change.add.filter((_, n) => n !== i) }); }} style={{ width: 40, height: 24, border: 0, background: 'none', color: t.muted, fontSize: 22, lineHeight: 1, cursor: 'pointer', padding: 0 }}>×</button>
                </div>
              ))}
              {edited && !q && !edited.places.length && <div style={{ padding: '12px 4px', fontSize: 13, color: t.muted }}>No city chosen, so the plane lands in {edited.key === home?.key && home?.city ? home.city : 'the middle of the country'}.</div>}
              {edited && !q && choices.length > 0 && <div style={{ padding: '16px 4px 4px', fontSize: 13, fontWeight: 700, color: t.muted }}>States</div>}
              {choices.map((c, i) => (
                <button key={`${i}${c.name}`} onClick={() => choose(c.place)} style={line}>
                  <span>{c.name}</span>{c.note && <span style={{ fontSize: 12, fontWeight: 600, color: c.note === 'Home' ? t.visited : t.muted, textAlign: 'right' }}>{c.note}</span>}
                </button>
              ))}
              {q && !choices.length && <div style={{ padding: 12, fontSize: 13, color: t.muted }}>No place matches "{query}"{picking === 'stop' && !anywhere ? ' in the countries you have been to' : ''}</div>}
            </div>
            {edited && <button onClick={shut} style={{ height: 48, flexShrink: 0, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>Done</button>}
          </div>
        )}
      </div>
    );
  };
}
