/**
 * The Social tab: the podium of passports, you against a friend, the departures board and the postcards.
 * The built app keeps what it already did well: adding friends, games, the sheets to add and remove a trip.
 */
import type * as ReactTypes from 'react';
import { COVERS, coverById, drawCover } from './covers';
import type { AppTheme } from './palettes';
import { cardsOf, chaseOf, departuresOf, first, lastOf, meetingsOf, rankingOf, sceneOf, travelersOf, type Card, type Departure, type Place, type Traveler } from './social-data';
import { monthName, thisMonth } from './trips';

type Theme = AppTheme & { danger: string };
type Css = ReactTypes.CSSProperties;
interface Like { handle: string; card: string; likes: number; mine: boolean; names: string[] | null }
interface Deps {
  React: typeof ReactTypes;
  useStore(): any;
  themeOf(id: string): Theme;
  nameOf(code: string): string;
  friendName(friend: any): string;
  continentOf(code: string): string | undefined;
  headingFont: string;
  Stamp: ReactTypes.ComponentType<{ code: string; date?: number; size?: number }>;
  sound(name: 'tap' | 'success'): void;
  /** Gets the newest from friends. */
  sync(): Promise<unknown>;
  places?: { add(code: string, as: 'wish'): Promise<unknown>; remove(code: string, as: 'wish'): Promise<unknown> };
  matches?(): Promise<any[]>;
  likes?: { load(): Promise<Like[]>; give(handle: string, card: string, on: boolean): Promise<void> };
  /** Saves whether your trips to a country in a month are confirmed. */
  confirm?(code: string, month: string, on: boolean): Promise<unknown>;
  AddSheet?: ReactTypes.ComponentType<{ month: string; now: string; onClose(): void }>;
  RemoveSheet?: ReactTypes.ComponentType<{ item: { code: string; month: string; name: string }; now: string; onClose(): void }>;
}
/** Asks the Social tab to show another page. */
export const OPEN = 'wayfarer-social', PLAN = 'wayfarer.plan-trip';
const GUEST = 'guest@wayfarer.app';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ICONS = {
  plus: 'M12 5v14M5 12h14', next: 'M9 5l7 7-7 7', back: 'M15 5l-7 7 7 7', heart: 'M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20z',
  plane: 'M21 4L3 11l6 2.500L12 20l3-5 6-11zM9 13.500L21 4', chat: 'M5 5h14v10H11l-4 4v-4H5z', book: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 6.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM9 17h6',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', cal: 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8 3v4M16 3v4',
  pencil: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500',
  star: 'M12 4l2.400 5 5.600.700-4 3.900 1 5.400-5-2.700-5 2.700 1-5.400-4-3.900 5.600-.700z', check: 'M5 12.500l4.500 4.500L19 7.500', close: 'M6 6l12 12M18 6L6 18',
};

export function makeSocial(deps: Deps) {
  const { React, useStore, themeOf, nameOf, friendName, headingFont, Stamp, sound } = deps;
  const { useCallback, useEffect, useMemo, useRef, useState } = React;
  /** The smallest phones, where a row has no room to spare. */
  const narrow = () => innerWidth < 350;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const heading = (size: number, more: Css = {}): Css => ({ fontFamily: headingFont, fontWeight: 800, fontSize: size, lineHeight: 1.15, ...more });
  const row: Css = { display: 'flex', alignItems: 'center', gap: 10 };
  const clear: Css = { border: 0, background: 'none', padding: 0, margin: 0, font: 'inherit', color: 'inherit', textAlign: 'inherit', cursor: 'pointer' };
  const card = (t: Theme, glow = false): Css => ({ background: t.surface, border: `1px solid ${glow ? t.visited : t.line}`, borderRadius: 16, padding: '12px 14px', ...(glow && { boxShadow: `0 0 20px ${t.visited}33` }) });
  const button = (t: Theme, main = true): Css => ({
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, height: 44, padding: '0 14px', borderRadius: 12, font: 'inherit', fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', cursor: 'pointer',
    border: `1px solid ${main ? t.accent : t.line}`, background: main ? t.accent : t.surface, color: main ? t.accentInk : t.ink,
  });
  const pill = (t: Theme, on = false): Css => ({ ...button(t, on), height: 36, padding: '0 clamp(7px, 3.1vw, 12px)', borderRadius: 18, gap: 'clamp(4px, 1.5vw, 6px)', fontSize: 13, fontWeight: 600 });
  const muted = (t: Theme): Css => ({ color: t.muted, fontSize: 12, lineHeight: 1.35 });
  /** One column down the middle, also on a computer. */
  const column: Css = { width: '100%', maxWidth: 520, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 };
  const scroller: Css = { flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', padding: '2px 16px 30px' };

  const Icon = ({ name, size = 18, width = 2, fill }: { name: keyof typeof ICONS; size?: number; width?: number; fill?: boolean }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}><path d={ICONS[name]} /></svg>
  );
  const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const Face = ({ who, t, size = 38, more }: { who: Traveler; t: Theme; size?: number; more?: Css }) => (
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: '50%', flex: 'none', display: 'inline-grid', placeItems: 'center', overflow: 'hidden', background: who.me ? t.ink : t.accent, color: who.me ? t.bg : t.accentInk, fontWeight: 800, fontSize: Math.round(size * 0.36), ...more }}>
      {who.avatar ? <img src={who.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : who.me ? 'You'.slice(0, size < 34 ? 1 : 3) : initials(who.name)}
    </span>
  );
  /** A stamp on a scrap of passport paper, so its ink shows on dark themes too. */
  const PaperStamp = ({ code, month, size, turn = 0 }: { code: string; month?: string; size: number; turn?: number }) => (
    <span style={{ flex: 'none', display: 'block', background: '#F4EEDC', borderRadius: Math.round(size * 0.14), padding: Math.max(2, Math.round(size * 0.06)), transform: `rotate(${turn}deg)`, boxShadow: '0 4px 10px rgba(0,0,0,.3)', lineHeight: 0 }}>
      <Stamp code={code} date={month ? new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 15).getTime() : undefined} size={size} />
    </span>
  );
  const Passport = ({ who, width, turn = 0 }: { who: Traveler; width: number | string; turn?: number }) => {
    const id = `soc${React.useId().replace(/\W/g, '')}`, cover = coverById(who.cover), name = who.me ? '' : who.name;
    const html = useMemo(() => ({ __html: drawCover(cover, name, id) }), [cover, name, id]);
    return <svg viewBox="0 0 100 140" aria-hidden="true" style={{ display: 'block', width, aspectRatio: '100 / 140', borderRadius: 5, background: cover.bg, boxShadow: '0 12px 24px rgba(0,0,0,.42)', transform: `rotate(${turn}deg)`, flex: 'none' }} dangerouslySetInnerHTML={html} />;
  };
  /** The view from the window of a cover, without the cover. */
  const Scene = ({ id }: { id: string }) => {
    const key = `scn${React.useId().replace(/\W/g, '')}`, c = COVERS.find((x) => x.id === id)!;
    const html = useMemo(() => ({ __html: `<defs><linearGradient id="${key}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky[0]}"/><stop offset="1" stop-color="${c.sky[1]}"/></linearGradient></defs><rect x="0" y="20" width="100" height="100" fill="url(#${key})"/>${c.art(c)}` }), [c, key]);
    return <svg viewBox="17 32 66 72" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }} dangerouslySetInnerHTML={html} />;
  };

  /** Planning or confirmed, for a trip that is still to come. */
  const Status = ({ t, on }: { t: Theme; on: boolean }) => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, lineHeight: 1, color: on ? t.visited : t.muted }}><Icon name={on ? 'check' : 'pencil'} size={13} width={on ? 3 : 2} />{on ? 'Confirmed' : 'Planning'}</span>;
  const StatusPick = ({ t, on, set }: { t: Theme; on: boolean; set(on: boolean): void }) => (
    <div role="group" aria-label="Is the trip confirmed?" style={{ display: 'flex', gap: 8, flex: '1 1 210px' }}>{[false, true].map((x) => (
      <button key={String(x)} type="button" aria-pressed={on === x} onClick={() => { if (on !== x) { sound(x ? 'success' : 'tap'); set(x); } }}
        style={{ ...pill(t), height: 40, borderRadius: 12, flex: '1 1 0', ...(on === x && { border: `1px solid ${t.accent}`, background: t.accent, color: t.accentInk }) }}><Icon name={x ? 'check' : 'pencil'} size={15} width={x ? 3 : 2} />{x ? 'Confirmed' : 'Planning'}</button>))}</div>
  );

  /** Hands a message to the phone's own share sheet; without one it is copied. */
  function useAsk(): [string, (text: string) => void] {
    const [note, setNote] = useState('');
    useEffect(() => { if (!note) return; const timer = setTimeout(() => setNote(''), 2600); return () => clearTimeout(timer); }, [note]);
    return [note, async (text) => {
      sound('tap');
      try {
        if (navigator.share) { await navigator.share({ text }); return; }
        await navigator.clipboard.writeText(text);
        setNote('Message copied. Paste it in any chat.');
      } catch (error) { if ((error as Error)?.name !== 'AbortError') setNote('Your phone did not let us share that.'); }
    }];
  }
  const Note = ({ t, text }: { t: Theme; text: string }) => (text ? <div role="status" style={{ position: 'fixed', left: 16, right: 16, bottom: 'calc(96px + env(safe-area-inset-bottom))', zIndex: 70, margin: '0 auto', width: 'fit-content', padding: '10px 14px', borderRadius: 12, background: t.ink, color: t.bg, fontSize: 13, fontWeight: 600, boxShadow: '0 8px 20px rgba(0,0,0,.35)' }}>{text}</div> : null);
  const useSync = () => useEffect(() => { deps.sync().catch(() => { /* offline: what is on the phone stays */ }); }, []);

  // ---- 1. Podium ----
  interface RankingProps {
    state: any; t: Theme; loggedIn: boolean;
    /** A game or a friend is open on top, so what waits may be different afterwards. */
    covered: boolean;
    text: string; setText(text: string): void; note: { ok: boolean; text: string } | null; add(): void;
    pending: { handle: string; name: string }[]; accept(handle: string): void;
    open(handle: string): void; games(match?: string): void;
  }
  function Ranking({ state, t, loggedIn, covered, text, setText, note, add, pending, accept, open, games }: RankingProps) {
    const [adding, setAdding] = useState(false), [turn, setTurn] = useState<any>(null);
    const field = useRef<HTMLInputElement>(null);
    const all = useMemo(() => travelersOf(state, friendName), [state]);
    const places = useMemo(() => rankingOf(all), [all]), chase = chaseOf(places);
    useEffect(() => { if (adding) field.current?.focus(); }, [adding]);
    useEffect(() => {
      let old = false;
      if (loggedIn && !covered) deps.matches?.().then((list) => { if (!old) setTurn(list.find((m) => m.status === 'active' && m.yourTurn) ?? null); }).catch(() => { /* the Games page says what is wrong */ });
      return () => { old = true; };
    }, [loggedIn, covered]);
    const top = places.slice(0, 3), stand = (p: Place | undefined, spot: 1 | 2 | 3) => {
      if (!p) return (
        <button key={spot} onClick={() => { sound('tap'); setAdding(true); }} aria-label="Add a friend to the podium" style={{ ...clear, flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', textAlign: 'center', color: t.muted }}>
          <span style={{ width: '74%', maxWidth: 90, aspectRatio: '100 / 140', boxSizing: 'border-box', border: `2px dashed ${t.muted}`, borderRadius: 8, display: 'grid', placeItems: 'center', marginBottom: 10, transform: `rotate(${spot === 2 ? -5 : 5}deg)` }}><Icon name="plus" size={26} /></span>
          <span style={{ width: '100%', height: spot === 2 ? 74 : 58, boxSizing: 'border-box', borderRadius: '14px 14px 0 0', background: t.line, color: t.ink, display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700, padding: '0 6px' }}>Add a friend</span>
        </button>);
      const gold = spot === 1;
      const inside = <>
        <span style={{ marginBottom: -14, zIndex: 1, width: gold ? '92%' : '78%', maxWidth: gold ? 112 : 94, display: 'block' }}><Passport who={p.who} width="100%" turn={gold ? 0 : spot === 2 ? -5 : 5} /></span>
        <span style={{ width: '100%', height: gold ? 126 : spot === 2 ? 98 : 82, borderRadius: '14px 14px 0 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '14px 6px 0', boxSizing: 'border-box', background: gold ? t.accent : t.line, color: gold ? t.accentInk : t.ink }}>
          <span style={heading(gold ? 33 : 26, { lineHeight: 1 })}>{p.count}</span>
          <span style={{ fontSize: 13, fontWeight: 700, marginTop: 3, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{first(p.who.name)}</span>
        </span></>;
      const style: Css = { ...clear, flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', textAlign: 'center' };
      const label = `${p.rank}. ${p.who.name}, ${p.count} ${p.count === 1 ? 'country' : 'countries'}`;
      return p.who.me ? <div key={spot} role="img" aria-label={label} style={{ ...style, cursor: 'default' }}>{inside}</div>
        : <button key={spot} onClick={() => { sound('tap'); open(p.who.handle); }} aria-label={label} style={style}>{inside}</button>;
    };
    return (
      <div className="wf-scroll" style={{ ...scroller, margin: '0 -16px' }}><div style={column}>
        <div style={{ ...row, justifyContent: 'space-between', gap: 6 }}>
          <span style={heading(21, { fontSize: 'clamp(17px, 5.3vw, 21px)' })}>Leaderboard</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => { sound('tap'); games(); }} style={pill(t)}>{!narrow() && <Icon name="bolt" size={16} />}Games</button>
            <button aria-expanded={adding} aria-label="Add a friend" onClick={() => { sound('tap'); setAdding(!adding); }} style={pill(t)}><Icon name={adding ? 'close' : 'plus'} size={16} width={2.6} />Add</button>
          </div>
        </div>
        {adding && (loggedIn ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <input ref={field} value={text} maxLength={11} onChange={(e) => setText(e.target.value.replace(/^@/, '').slice(0, 10))} onKeyDown={(e) => e.key === 'Enter' && add()}
              placeholder="@username" aria-label="Friend's handle" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" name="wf-friend-handle"
              style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 12px', fontSize: 16 }} />
            <button onClick={add} style={button(t)}>Send request</button>
          </div>
        ) : <div style={{ ...card(t), fontSize: 13 }}>Sign up to add friends.</div>)}
        {note && <div role="status" style={{ fontSize: 13, color: note.ok ? t.ink : t.danger }}>{note.text}</div>}
        {pending.map((p) => (
          <div key={p.handle} style={{ ...card(t, true), ...row, padding: '8px 8px 8px 14px' }}>
            <div style={{ flex: 1, minWidth: 0 }}><b>{p.name}</b><div style={muted(t)}>@{p.handle} wants to be friends</div></div>
            <button onClick={() => accept(p.handle)} aria-label={`Accept ${p.name}`} style={{ ...button(t), height: 40 }}>Accept</button>
          </div>
        ))}
        <div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, paddingTop: 12, background: `radial-gradient(ellipse at 50% 40%, ${t.accent}38, transparent 64%)` }}>
            {stand(top[1], 2)}{stand(top[0], 1)}{stand(top[2], 3)}
          </div>
          <div style={{ ...card(t), borderRadius: '0 0 16px 16px' }}>
            {chase ? <>
              <div style={{ ...row, justifyContent: 'space-between' }}><b style={{ fontSize: 14 }}>{chase.text}</b>{chase.of > 1 && <span style={{ ...muted(t), whiteSpace: 'nowrap' }}>{chase.done} of {chase.of}</span>}</div>
              <div style={{ height: 7, borderRadius: 4, background: t.line, marginTop: 9, overflow: 'hidden' }}><div style={{ width: `${(100 * chase.done) / chase.of}%`, height: '100%', borderRadius: 4, background: t.accent }} /></div>
            </> : <div style={{ textAlign: 'center', fontSize: 14 }}><b>It is lonely at the top</b><div style={{ ...muted(t), marginTop: 3 }}>{loggedIn ? 'Tap Add and send a friend your first request.' : 'Sign up to add friends and see who leads.'}</div></div>}
          </div>
        </div>
        {turn && <div style={{ ...card(t, true), ...row, padding: '10px 10px 10px 14px' }}>
          <span style={{ color: t.visited, display: 'flex' }}><Icon name="bolt" size={22} /></span>
          <div style={{ flex: 1, minWidth: 0 }}><b>Your turn against {first((turn.youAre === 'host' ? turn.guestName : turn.hostName) ?? 'a friend')}</b><div style={muted(t)}>{turn.title}</div></div>
          <button onClick={() => { sound('tap'); games(turn.id); }} style={{ ...button(t), height: 40 }}>Play</button>
        </div>}
        {places.length > 3 && <div>{places.slice(3).map((p) => {
          const last = lastOf(p.who);
          const inside = <>
            <span style={heading(17, { width: 20, color: t.muted })}>{p.rank}</span><Face who={p.who} t={t} />
            <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.who.name}</b>{last && <span style={{ ...muted(t), display: 'block' }}>Last: {nameOf(last.code)}, {monthName(last.month)}</span>}</span>
            {last && <PaperStamp code={last.code} month={last.month} size={40} turn={-7} />}<span style={heading(19, { minWidth: 26, textAlign: 'right' })}>{p.count}</span></>;
          const style: Css = { ...clear, ...row, width: '100%', boxSizing: 'border-box', minHeight: 56, padding: '7px 4px', borderTop: `1px solid ${t.line}`, textAlign: 'left', fontSize: 14 };
          return p.who.me ? <div key={p.who.handle} style={{ ...style, cursor: 'default', background: t.surface }}>{inside}</div>
            : <button key={p.who.handle} onClick={() => { sound('tap'); open(p.who.handle); }} style={style}>{inside}</button>;
        })}</div>}
      </div></div>
    );
  }

  // ---- 2. You against a friend ----
  interface VersusProps { state: any; friend: any; codes: string[]; t: Theme; won: number; lost: number; back(): void; challenge(): void; passport(): void; photo(): void }
  function Versus({ state, friend, codes, t, won, lost, back, challenge, passport, photo }: VersusProps) {
    const [me, them] = useMemo(() => { const all = travelersOf({ ...state, friends: [friend] }, friendName); return [all[0], { ...all[1], codes, count: codes.length }]; }, [state, friend, codes]);
    const [note, ask] = useAsk(), name = first(them.name);
    const both = codes.filter((c) => me.codes.includes(c)).length, mine = me.codes.length - both, theirs = codes.length - both;
    const lands = (list: string[]) => new Set(list.map(deps.continentOf).filter(Boolean)).size;
    const tip = state.wish.find((c: string) => codes.includes(c));
    const line = (label: string, a: number, b: number) => (
      <div key={label} style={{ ...row, padding: '7px 2px', borderTop: `1px solid ${t.line}` }}>
        <span style={heading(18, { width: 44, color: a > b ? t.visited : t.ink })}>{a}</span><span style={{ ...muted(t), flex: 1, textAlign: 'center', fontSize: 13 }}>{label}</span><span style={heading(18, { width: 44, textAlign: 'right', color: b > a ? t.wish : t.ink })}>{b}</span>
      </div>
    );
    const part = (n: number, color: string, ink: string, radius: string) => (n > 0 ? <span style={{ flex: `${n} 1 0`, minWidth: 30, background: color, color: ink, borderRadius: radius, display: 'grid', placeItems: 'center' }}>{n}</span> : null);
    return <>
      <div style={{ ...row, justifyContent: 'space-between' }}>
        <button onClick={back} aria-label="Back to friends" style={pill(t)}><Icon name="back" size={16} />Friends</button>
        <div style={{ ...row, gap: 8, minWidth: 0 }}><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: t.ink }}>{them.name}</b>
          {them.avatar ? <button onClick={photo} aria-label={`Photo of ${them.name}`} style={{ ...clear, borderRadius: '50%', lineHeight: 0 }}><Face who={them} t={t} size={36} /></button> : <Face who={them} t={t} size={36} />}</div>
      </div>
      <div role="img" aria-label={`Your passport against ${name}'s`} style={{ position: 'relative', flex: 'none', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 32, padding: '20px 0', borderRadius: 20, background: `linear-gradient(90deg, ${t.visited}40, transparent 46% 54%, ${t.wish}40)` }}>
        <Passport who={me} width="min(31%, 126px)" turn={-7} /><Passport who={them} width="min(31%, 126px)" turn={7} />
        <span style={heading(18, { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 52, height: 52, boxSizing: 'border-box', borderRadius: '50%', display: 'grid', placeItems: 'center', background: t.bg, color: t.ink, border: `2px solid ${t.ink}` })}>VS</span>
      </div>
      <div style={{ color: t.ink }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, marginBottom: 7, fontSize: 14, fontWeight: 700 }}><span style={{ color: t.visited }}>You {me.codes.length}</span><span>{both} in common</span><span style={{ color: t.wish, textAlign: 'right' }}>{name} {codes.length}</span></div>
        <div role="img" aria-label={`Only you ${mine}, both ${both}, only ${name} ${theirs}`} style={{ display: 'flex', gap: 3, height: 30, fontWeight: 800, fontSize: 14, borderRadius: 9, overflow: 'hidden', background: t.line }}>
          {part(mine, t.visited, t.dark ? t.bg : '#FFFFFF', '9px 3px 3px 9px')}{part(both, t.ink, t.bg, '3px')}{part(theirs, t.wish, t.dark ? t.bg : '#FFFFFF', '3px 9px 9px 3px')}
        </div>
      </div>
      <div style={{ color: t.ink }}>{line('Continents', lands(me.codes), lands(codes))}{line('Landmarks', state.landmarks?.length ?? 0, friend.landmarks?.length ?? 0)}{line('Games won', won, lost)}</div>
      {tip && <button onClick={() => ask(`You have been to ${nameOf(tip)}, and it is on my wish list! Any tips?`)} style={{ ...clear, ...card(t), ...row, color: t.ink, textAlign: 'left', padding: '9px 14px' }}>
        <PaperStamp code={tip} size={46} turn={-7} /><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 14 }}>Ask {name} about {nameOf(tip)}</b><span style={{ ...muted(t), display: 'block' }}>It is on your wish list, and {name} has been</span></span><Icon name="next" />
      </button>}
      <div style={{ display: 'flex', gap: 8 }}>
        {([['bolt', 'Challenge', challenge], ['book', 'Passport', passport], ['cal', 'Plan trip', () => { try { sessionStorage.setItem(PLAN, '1'); } catch { /* the page opens without the question */ } dispatchEvent(new CustomEvent(OPEN, { detail: 'calendar' })); }]] as const).map(([icon, label, go], i) => (
          <button key={label} onClick={() => { sound('tap'); go(); }} style={{ ...button(t, !i), flex: '1 1 0', minWidth: 0, padding: '0 6px', fontSize: 13 }}><Icon name={icon} size={16} />{label}</button>))}
      </div>
      <Note t={t} text={note} />
    </>;
  }

  // ---- 3. Departures ----
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  /** Letters that flip until they get to the right one, as on the board at an airport. */
  function Flaps({ text, cells, t, hot, dim, open }: { text: string; cells: number; t: Theme; hot: boolean; dim: boolean; /** Only an outline: a plan, not a sure thing. */ open: boolean }) {
    const [step, setStep] = useState(() => (calm() ? 99 : 0));
    useEffect(() => {
      if (calm()) { setStep(99); return; }
      setStep(0);
      const timer = setInterval(() => setStep((s) => { if (s > cells + 5) clearInterval(timer); return s + 1; }), 45);
      return () => clearInterval(timer);
    }, [text, cells]);
    const word = text.length > cells ? `${text.slice(0, cells - 1)}…` : text, tile = t.dark ? t.line : t.ink, ink = open ? (hot ? t.visited : t.ink) : t.dark ? (hot ? t.visited : t.ink) : hot ? t.accentInk : t.bg;
    return <span aria-hidden="true" style={{ display: 'flex', gap: 2, flex: `${cells} 1 0`, minWidth: 0, maxWidth: cells * 19, opacity: dim ? 0.62 : 1 }}>{Array.from({ length: cells }, (_, i) => {
      const real = word[i] ?? '', shown = !real || real === ' ' || step > i + 5 ? real : LETTERS[(i * 7 + step * 5 + real.charCodeAt(0)) % 26];
      return <span key={i} style={{ flex: '1 1 0', minWidth: 0, height: 25, borderRadius: 3, display: 'grid', placeItems: 'center', font: '700 15px/1 ui-monospace, Menlo, Consolas, monospace', color: ink, boxSizing: 'border-box', ...(open ? { border: `1px dashed ${t.muted}88` } : { background: !t.dark && hot ? t.accent : tile, boxShadow: `inset 0 -12px 0 rgba(0,0,0,${t.dark ? 0.2 : 0.12})` }), position: 'relative' }}>{shown}{!open && <i style={{ position: 'absolute', left: 0, right: 0, top: 12, height: 1, background: 'rgba(0,0,0,.45)' }} />}</span>;
    })}</span>;
  }
  const spoken = (m: string) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 15).toLocaleDateString('en-US', { month: 'long' });
  const SHORT: Record<string, string> = { us: 'USA', gb: 'UK', ae: 'UAE' };
  /** What fits on the board: "Bosnia", not "Bosnia and…". */
  const boardName = (r: Departure, cells: number) => {
    const name = (r.cities[0]?.split(',')[0] ?? nameOf(r.code)).trim();
    return (name.length <= cells ? name : r.cities[0] ? name : SHORT[r.code] ?? name.split(' and ')[0]).toUpperCase();
  };

  function Departures() {
    const state = useStore(), t = themeOf(state.theme), now = thisMonth(), thisYear = Number(now.slice(0, 4));
    const [year, setYear] = useState(thisYear), [only, setOnly] = useState<string | null>(null), [openRow, setOpenRow] = useState<string | null>(null);
    const [when, setWhen] = useState(() => { try { const asked = sessionStorage.getItem(PLAN); sessionStorage.removeItem(PLAN); return !!asked; } catch { return false; } });
    const [adding, setAdding] = useState<string | null>(null), [removing, setRemoving] = useState<Departure | null>(null), [note, ask] = useAsk();
    useSync();
    const all = useMemo(() => travelersOf(state, friendName), [state]), rows = useMemo(() => departuresOf(all), [all]), meetings = useMemo(() => meetingsOf(rows, now), [rows, now]);
    const years = rows.map((r) => Number(r.month.slice(0, 4))), from = Math.min(thisYear - 1, ...years), to = Math.max(thisYear + 1, ...years);
    const inYear = rows.filter((r) => r.month.startsWith(`${year}-`)), shown = only ? inYear.filter((r) => r.month === only) : inYear;
    const hot = new Set(meetings.flatMap((m) => [m.mine.id, ...m.others.map((o) => o.id)])), meet = meetings.find((m) => !only || m.mine.month === only);
    const Add = deps.AddSheet!, Remove = deps.RemoveSheet!;
    const turnYear = (to: number) => { sound('tap'); setYear(to); setOnly(null); setOpenRow(null); };
    const arrow = (by: 1 | -1) => { const off = by < 0 ? year <= from : year >= to; return <button disabled={off} onClick={() => turnYear(year + by)} aria-label={by < 0 ? 'Year before' : 'Year after'} style={{ ...clear, width: 'clamp(28px, 9vw, 36px)', height: 40, display: 'grid', placeItems: 'center', color: t.ink, opacity: off ? 0.3 : 1 }}><Icon name={by < 0 ? 'back' : 'next'} size={17} /></button>; };
    const startAdding = () => { sound('tap'); if (only) setAdding(only); else setWhen(true); };
    // The board opens at this month, with what is over above it.
    const scroll = useRef<HTMLDivElement>(null), nowRow = useRef<HTMLDivElement>(null);
    useEffect(() => { const box = scroll.current, at = nowRow.current; if (box) box.scrollTop = at && year === thisYear && !only && inYear[0]?.month < now ? at.offsetTop - box.offsetTop - 30 : 0; }, [year, only]);
    const nextUp = inYear.find((r) => r.month >= now)?.id;
    const sure = !!meet && [meet.mine, ...meet.others].every((r) => r.booked);
    const names = meet ? meet.others.map((o) => first(o.who.name)) : [];
    return (
      <div className="wf-scroll" style={{ ...scroller, color: t.ink, fontSize: 14, position: 'relative' }}><div style={column}>
        <div style={{ ...row, justifyContent: 'space-between' }}>
          <div style={{ ...row, gap: 2 }}><span style={heading(21, { fontSize: 'clamp(17px, 5.3vw, 21px)' })}>Departures</span>{arrow(-1)}<b style={{ fontVariantNumeric: 'tabular-nums' }}>{year}</b>{arrow(1)}</div>
          <button onClick={startAdding} style={{ ...button(t), height: 40, padding: '0 clamp(8px, 3vw, 12px)' }}><Icon name="plus" size={16} width={2.8} />{narrow() ? 'Add' : 'Add trip'}</button>
        </div>
        <div role="group" aria-label={`Months of ${year}`} style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)' }}>{MONTHS.map((m, i) => {
          const id = `${year}-${String(i + 1).padStart(2, '0')}`, trips = inYear.filter((r) => r.month === id), n = trips.length, on = only === id;
          return <button key={m} aria-pressed={on} aria-label={`${m}, ${n} ${n === 1 ? 'trip' : 'trips'}`} onClick={() => { sound('tap'); setOnly(on ? null : id); setOpenRow(null); }}
            style={{ ...clear, height: 44, borderRadius: 10, textAlign: 'center', fontWeight: 700, fontSize: 13, color: on ? t.accentInk : n || id === now ? t.ink : t.muted, background: on ? t.accent : 'none', boxShadow: id === now && !on ? `inset 0 0 0 1px ${t.line}` : 'none' }}>
            {m[0]}<span aria-hidden="true" style={{ display: 'flex', gap: 2, justifyContent: 'center', height: 6, marginTop: 4 }}>{trips.slice(0, 3).map((r) => { const color = on ? t.accentInk : t.accent, sure = r.booked || id < now; return <i key={r.id} style={{ width: 6, height: 6, boxSizing: 'border-box', borderRadius: '50%', border: `1.5px solid ${color}`, background: sure ? color : 'none' }} />; })}</span>
          </button>;
        })}</div>
        <div style={{ ...card(t), padding: '10px 6px 6px', background: t.dark ? t.ocean : t.surface }}>
          {shown.length > 0 && <div aria-hidden="true" style={{ ...muted(t), display: 'flex', gap: 9, padding: '0 10px 5px', fontSize: 11, letterSpacing: 0.6 }}><span style={{ width: 52 }}>MONTH</span><span style={{ flex: 1 }}>TO</span><span>WHO</span></div>}
          <div ref={scroll} className="wf-scroll" style={{ maxHeight: `max(190px, calc(100dvh - ${meet ? 540 : 400}px))`, overflowY: 'auto' }}>
            {shown.map((r) => {
              const lit = hot.has(r.id), open = openRow === r.id, over = r.month < now, plan = !over && !r.booked, where = `${r.cities.slice(0, 3).join(', ')}${r.cities.length ? ', ' : ''}${nameOf(r.code)}`;
              return <div key={r.id} ref={r.id === nextUp ? nowRow : undefined} style={{ borderRadius: 10, background: lit ? `${t.accent}22` : 'none', marginBottom: 2 }}>
                <button aria-expanded={open} aria-label={`${r.who.me ? 'You' : r.who.name}: ${where}, ${monthName(r.month, 'long')}${over ? '' : r.booked ? ', confirmed' : ', planning'}`} onClick={() => { sound('tap'); setOpenRow(open ? null : r.id); }} style={{ ...clear, ...row, gap: 9, width: '100%', boxSizing: 'border-box', padding: '8px 10px' }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'flex', gap: 9 }}>
                      <span style={{ width: 52, display: 'flex', flex: 'none' }}><Flaps text={MONTHS[Number(r.month.slice(5)) - 1].toUpperCase()} cells={3} t={t} hot={lit} dim={over} open={plan} /></span>
                      <span style={{ flex: 1, minWidth: 0, display: 'flex' }}><Flaps text={boardName(r, 11)} cells={11} t={t} hot={lit} dim={over} open={plan} /></span>
                    </span>
                    {!over && <span style={{ display: 'block', margin: '6px 0 0 61px', lineHeight: 0 }}><Status t={t} on={r.booked} /></span>}
                  </span>
                  <Face who={r.who} t={t} size={29} />
                </button>
                {open && <div style={{ padding: '0 10px 10px', ...row, flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ flex: '1 1 150px', fontSize: 13 }}><b>{r.who.me ? 'You' : r.who.name}</b><span style={{ color: t.muted }}> · {where}</span></span>
                  {r.who.me && !over && <StatusPick t={t} on={r.booked} set={(on) => { deps.confirm!(r.code, r.month, on); }} />}
                  {r.who.me ? <button onClick={() => setRemoving(r)} style={{ ...pill(t), color: t.danger }}>Remove</button>
                    : <button onClick={() => ask(over ? `How was ${r.cities[0] ?? nameOf(r.code)}? I saw your trip on Safarpolis.` : `I saw you are ${r.booked ? 'going' : 'planning a trip'} to ${r.cities[0] ?? nameOf(r.code)} in ${spoken(r.month)}! Tell me more.`)} style={pill(t)}><Icon name="chat" size={15} />Ask {first(r.who.name)}</button>}
                </div>}
              </div>;
            })}
            {!shown.length && <div style={{ padding: '18px 12px 20px', textAlign: 'center' }}><b>{only ? `Nothing in ${monthName(only, 'long')}` : `No trips in ${year} yet`}</b><div style={{ ...muted(t), marginTop: 4 }}>Trips with a month show up here, yours and your friends'.</div></div>}
          </div>
        </div>
        {meet && <div style={{ ...card(t, true) }}>
          <div style={{ ...row, gap: 14 }}><PaperStamp code={meet.mine.code} size={68} turn={-8} />
            <div style={{ flex: 1, minWidth: 0 }}><div style={{ display: 'flex' }}>{[meet.mine, ...meet.others].slice(0, 4).map((r, i) => <Face key={r.id} who={r.who} t={t} size={28} more={i ? { marginLeft: -7, boxShadow: `0 0 0 2px ${t.surface}` } : undefined} />)}</div>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 6, lineHeight: 1.3 }}>{names.length === 1 ? `You and ${names[0]} ${sure ? 'are' : 'could'} both${sure ? '' : ' be'}` : `You, ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} ${sure ? 'are' : 'could be'}`} in {nameOf(meet.mine.code)} in {spoken(meet.mine.month)}</div></div></div>
          <button onClick={() => ask(`We ${sure ? 'are' : 'could'} both${sure ? '' : ' be'} in ${nameOf(meet.mine.code)} in ${spoken(meet.mine.month)}! Want to plan it together?`)} style={{ ...button(t), width: '100%', marginTop: 11 }}><Icon name="plane" />Plan it together</button>
        </div>}
      </div>
      {when && <div role="dialog" aria-modal="true" aria-label="When is the trip?" onClick={() => setWhen(false)} style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,.55)', display: 'grid', placeItems: 'center', padding: 16 }}>
        <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(380px, 100%)', boxSizing: 'border-box', background: t.bg, border: `1px solid ${t.line}`, borderRadius: 18, padding: 16 }}>
          <div style={{ ...row, justifyContent: 'space-between', marginBottom: 10 }}><span style={heading(20)}>When is the trip?</span><div style={{ ...row, gap: 0 }}>{arrow(-1)}<b>{year}</b>{arrow(1)}</div></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>{MONTHS.map((m, i) => { const id = `${year}-${String(i + 1).padStart(2, '0')}`; return <button key={m} onClick={() => { sound('tap'); setWhen(false); setAdding(id); }} style={{ ...button(t, id === now), padding: 0 }}>{m}</button>; })}</div>
          <button onClick={() => setWhen(false)} style={{ ...button(t, false), width: '100%', marginTop: 10 }}>Cancel</button>
        </div>
      </div>}
      {adding && <Add month={adding} now={now} onClose={() => { setYear(Number(adding.slice(0, 4))); setAdding(null); }} />}
      {removing && <Remove item={{ code: removing.code, month: removing.month, name: nameOf(removing.code) }} now={now} onClose={() => { setRemoving(null); setOpenRow(null); }} />}
      <Note t={t} text={note} /></div>
    );
  }

  // ---- 4. Postcards ----
  const ago = (at: number) => { const days = Math.floor((Date.now() - at) / 864e5); return days < 1 ? 'Today' : days < 2 ? 'Yesterday' : days < 7 ? `${days} days ago` : new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
  const listOf = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names[0]}, ${names[1]} and ${names.length - 2} more`);

  function Postcards() {
    const stampSize = narrow() ? 46 : 60;
    const state = useStore(), t = themeOf(state.theme), loggedIn = !!state.user && state.user.email !== GUEST;
    const [who, setWho] = useState<string | null>(null), [many, setMany] = useState(12), [likes, setLikes] = useState<Like[] | null>(null), [photo, setPhoto] = useState<{ src: string; label: string } | null>(null), [note, ask] = useAsk(), [trouble, setTrouble] = useState('');
    useSync();
    const load = useCallback(() => (loggedIn && deps.likes ? deps.likes.load().then(setLikes).catch(() => { /* without a connection there are no hearts, the cards still work */ }) : undefined), [loggedIn]);
    useEffect(() => { load(); }, [load]);
    useEffect(() => { if (!trouble) return; const timer = setTimeout(() => setTrouble(''), 2600); return () => clearTimeout(timer); }, [trouble]);
    const all = useMemo(() => travelersOf(state, friendName), [state]), cards = useMemo(() => cardsOf(all), [all]);
    const shown = cards.filter((c) => !who || c.who.handle === who), fresh = new Set(cards.filter((c) => c.kind !== 'plan' && Date.now() - c.at < 45 * 864e5).map((c) => c.who.handle));
    const heart = async (c: Card, had: Like | undefined) => {
      const on = !had?.mine, same = (l: Like) => l.handle === c.who.handle && l.card === c.id;
      sound(on ? 'success' : 'tap');
      setLikes((list) => [...(list ?? []).filter((l) => !same(l)), { handle: c.who.handle, card: c.id, names: null, mine: on, likes: Math.max(0, (had?.likes ?? 0) + (on ? 1 : -1)) }]);
      try { await deps.likes!.give(c.who.handle, c.id, on); } catch { setTrouble('That heart did not get through. Try again.'); load(); }
    };
    const wish = (code: string) => {
      if (state.visited.includes(code)) return <span style={{ ...pill(t), cursor: 'default', color: t.muted }}><Icon name="check" size={15} width={2.6} />You have been</span>;
      const on = state.wish.includes(code);
      return <button aria-pressed={on} onClick={() => { sound(on ? 'tap' : 'success'); (on ? deps.places!.remove(code, 'wish') : deps.places!.add(code, 'wish')).catch(() => setTrouble('That did not work. Try again.')); }} style={{ ...pill(t), ...(on && { color: t.wish, border: `1px solid ${t.wish}` }) }}><Icon name="star" size={15} fill={on} />{on ? 'On your list' : 'I want to go'}</button>;
    };
    const draw = (c: Card) => {
      const name = c.who.me ? 'You' : first(c.who.name);
      if (c.kind === 'plan') return <div key={c.id} style={{ ...card(t), ...row, fontSize: 14 }}><Face who={c.who} t={t} size={36} /><div style={{ flex: 1, minWidth: 0 }}><b>{name}</b> is {c.booked ? 'going' : 'planning a trip'} to <b style={{ color: t.visited }}>{c.cities[0]?.split(',')[0] ?? nameOf(c.code)}</b><div style={muted(t)}>{c.cities[0] ? `${nameOf(c.code)}, ` : ''}{monthName(c.month, 'long')}</div></div><span style={{ color: t.visited, display: 'flex' }}><Icon name="plane" size={20} /></span></div>;
      if (c.kind === 'added') return <div key={c.id} style={{ ...card(t), fontSize: 14 }}><div style={row}><Face who={c.who} t={t} size={36} /><div style={{ flex: 1, minWidth: 0 }}><b>{name}</b> added {c.codes.length === 1 ? <b style={{ color: t.visited }}>{nameOf(c.codes[0])}</b> : <b style={{ color: t.visited }}>{c.codes.length} countries</b>}<div style={muted(t)}>{ago(c.at)}</div></div></div>
        <div style={{ display: 'flex', gap: 9, margin: '5px -4px -4px', padding: 6, overflow: 'hidden' }}>{c.codes.slice(0, 5).map((code, i) => <PaperStamp key={code} code={code} size={50} turn={i % 2 ? 4 : -4} />)}</div>{c.codes.length > 1 && <div style={{ ...muted(t), marginTop: 9 }}>{listOf(c.codes.map(nameOf))}</div>}</div>;
      const like = likes?.find((l) => l.handle === c.who.handle && l.card === c.id), place = nameOf(c.code), city = c.cities[0]?.split(',')[0];
      return <article key={`${c.who.handle}:${c.id}`} aria-label={`${name}: ${city ? `${city}, ` : ''}${place}, ${monthName(c.month, 'long')}`} style={{ ...card(t), padding: 10, fontSize: 14 }}>
        <div style={{ display: 'flex', gap: narrow() ? 9 : 12, height: 140 }}>
          {c.photo ? <button onClick={() => setPhoto({ src: c.photo!, label: `${c.who.me ? 'Your' : `${name}'s`} photo from ${place}` })} aria-label={`Open the photo from ${place}`} style={{ ...clear, width: '37%', flex: 'none', borderRadius: 11, overflow: 'hidden', background: t.line }}><img src={c.photo} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /></button>
            : <div style={{ width: '37%', flex: 'none', borderRadius: 11, overflow: 'hidden' }}><Scene id={sceneOf(c.code)} /></div>}
          <div style={{ flex: 1, minWidth: 0, borderLeft: `2px dashed ${t.line}`, paddingLeft: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative' }}>
            <div style={{ position: 'absolute', right: 2, top: 2 }}><PaperStamp code={c.code} month={c.month} size={stampSize} turn={(c.code.charCodeAt(1) % 11) - 5} /></div>
            <div style={{ ...row, gap: 8, paddingRight: stampSize + 14 }}><Face who={c.who} t={t} size={32} /><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</b></div>
            <div><div style={heading((city ?? place).length > 16 ? 15 : 18, { overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' })}>{city ?? place}</div>{city && <b style={{ color: t.visited, display: 'block', fontSize: 13 }}>{place}</b>}<div style={{ ...muted(t), marginTop: 2 }}>{monthName(c.month, 'long')}</div></div>
          </div>
        </div>
        {c.who.me ? like && like.likes > 0 && <div style={{ ...row, gap: 7, marginTop: 10, fontSize: 13 }}><span style={{ color: t.wish, display: 'flex' }}><Icon name="heart" size={16} fill /></span>{like.names?.length ? `${listOf(like.names.map(first))} ${like.names.length === 1 ? 'likes' : 'like'} this` : like.likes}</div>
          : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 10 }}>
            {likes && <button aria-pressed={!!like?.mine} aria-label={`Like, ${like?.likes ?? 0}`} onClick={() => heart(c, like)} style={{ ...pill(t), ...(like?.mine && { color: t.wish, border: `1px solid ${t.wish}` }) }}><Icon name="heart" size={16} fill={!!like?.mine} />{like?.likes ? like.likes : 'Like'}</button>}
            {wish(c.code)}
            <button onClick={() => ask(`How was ${city ?? place}? I saw your postcard on Safarpolis.`)} aria-label={`Ask ${name} about ${city ?? place}`} style={pill(t)}><Icon name="chat" size={15} />Ask</button>
          </div>}
      </article>;
    };
    return (
      <div className="wf-scroll" style={{ ...scroller, color: t.ink }}><div style={column}>
        {all.length > 1 && <div role="group" aria-label="Whose postcards" className="wf-scroll" style={{ display: 'flex', gap: 14, overflowX: 'auto', padding: '5px 5px 2px', margin: '0 -5px' }}>{all.map((p) => {
          const on = who === p.handle;
          return <button key={p.handle} aria-pressed={on} onClick={() => { sound('tap'); setWho(on ? null : p.handle); setMany(12); }} style={{ ...clear, flex: 'none', width: 56, textAlign: 'center' }}><Face who={p} t={t} size={46} more={{ boxShadow: `0 0 0 2px ${t.bg}, 0 0 0 4px ${on ? t.ink : fresh.has(p.handle) ? t.accent : t.line}`, opacity: who && !on ? 0.5 : 1 }} /><span style={{ ...muted(t), display: 'block', marginTop: 7, fontWeight: 600, color: on ? t.ink : t.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{first(p.name)}</span></button>;
        })}</div>}
        {all.length === 1 && <div style={{ ...card(t, true), fontSize: 14 }}><b>Postcards from your friends land here</b><div style={{ ...muted(t), marginTop: 3, fontSize: 13 }}>{loggedIn ? 'Add a friend on the Friends page. Their trips show up by themselves.' : 'Sign up to add friends. Their trips show up by themselves.'}</div></div>}
        {shown.slice(0, many).map(draw)}
        {!shown.length && <div style={{ textAlign: 'center', padding: '26px 10px' }}><b>{who && who !== all[0].handle ? `No postcards from ${first(all.find((p) => p.handle === who)?.name ?? 'them')} yet` : 'No postcards yet'}</b><div style={{ ...muted(t), marginTop: 4 }}>{who && who !== all[0].handle ? 'They show up when a country is added.' : 'Add a country or a trip, and it becomes a postcard.'}</div></div>}
        {shown.length > many && <button onClick={() => setMany(many + 12)} style={button(t, false)}>Show more</button>}
      </div>
      {photo && <div role="dialog" aria-modal="true" aria-label={photo.label} onClick={() => setPhoto(null)} style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(0,0,0,.92)', display: 'flex', flexDirection: 'column', padding: 'max(16px, env(safe-area-inset-top)) 16px 16px' }}>
        <button onClick={() => setPhoto(null)} aria-label="Close photo" style={{ ...clear, alignSelf: 'flex-end', width: 44, height: 44, display: 'grid', placeItems: 'center', color: '#FFFFFF' }}><Icon name="close" size={22} /></button>
        <img src={photo.src} alt={photo.label} style={{ flex: 1, minHeight: 0, width: '100%', objectFit: 'contain' }} />
      </div>}
      <Note t={t} text={trouble || note} /></div>
    );
  }

  return { Ranking, Versus, Departures, Postcards, StatusPick };
}
