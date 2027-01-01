/** The Me tab: your world on top, then your numbers, what comes next, and the way to your passport, awards and stats. */
import type * as ReactTypes from 'react';
import type { Cover } from './covers';
import { makeMeGlobe } from './me-globe';
import type { AppTheme } from './palettes';

interface Badge { id: string; name: string; cur: number; goal: number }
interface State { visited: string[]; landmarks?: string[]; user?: { handle?: string } | null; profile: { home?: string; bio?: string; pinned: string[] } }
interface Props {
  t: AppTheme; state: State; name: string; continents: number; badges: Badge[]; cover: Cover; newThisYear: number;
  photo(size: number): ReactTypes.ReactNode; problem: string;
  go(page: string): void;
}
interface Deps {
  React: typeof ReactTypes; headingFont: string; nameOf(key: string): string; sound(name: string): void;
  PassportCard: ReactTypes.ComponentType<{ cover: Cover; name: string; stamps: number; t: AppTheme; onOpen(): void; small?: boolean }>;
}

const COUNTRIES = [5, 10, 25, 50, 75, 100, 125, 150, 175, 195], LANDMARKS = [5, 10, 25, 50, 75, 100, 150, 200];
export interface Goal { what: 'countries' | 'landmarks'; text: string; now: number; of: number }
/** The next round number of countries and of landmarks. One you have reached makes place for the next. */
export function goalsOf(countries: number, landmarks: number, allLandmarks: number): Goal[] {
  const next = (what: Goal['what'], now: number, steps: number[]): Goal[] => {
    const of = steps.find((n) => n > now);
    return of ? [{ what, text: `See ${of === steps[steps.length - 1] ? `all ${of}` : of} ${what}`, now, of }] : [];
  };
  return [...next('countries', countries, COUNTRIES), ...next('landmarks', landmarks, [...LANDMARKS.filter((n) => n < allLandmarks), allLandmarks])];
}

const ICON = {
  share: 'M12 3v12M7 8l5-5 5 5M5 14v5h14v-5', edit: 'M4 20h4L19 9l-4-4L4 16z', more: 'M9 5l7 7-7 7',
  cup: 'M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8 20h8', bars: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  countries: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', landmarks: 'M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
};
const clip: ReactTypes.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

export function makeMe({ React, headingFont, nameOf, sound, PassportCard }: Deps) {
  const { useLayoutEffect, useRef, useState } = React;
  const Globe = makeMeGlobe(React, nameOf);
  const Icon = ({ d, size = 20, weight = 2 }: { d: string; size?: number; weight?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d={d} /></svg>
  );

  /** Share and Edit, next to the account menu at the top of the screen. */
  function MeButtons({ t, onShare, onEdit }: { t: AppTheme; onShare(): void; onEdit(): void }) {
    const look: ReactTypes.CSSProperties = { height: 36, borderRadius: 999, border: `1.5px solid ${t.accent}`, background: 'transparent', color: t.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13, fontWeight: 700, cursor: 'pointer' };
    return <>
      <button type="button" aria-label="Share my travel card" onClick={() => { sound('tap'); onShare(); }} style={{ ...look, width: 36, padding: 0 }}><Icon d={ICON.share} size={16} weight={2.2} /></button>
      <button type="button" aria-label="Edit profile" onClick={() => { sound('tap'); onEdit(); }} style={{ ...look, padding: '0 13px' }}><Icon d={ICON.edit} size={14} weight={2.2} />Edit</button>
    </>;
  }

  function Me({ t, state, name, continents, badges, cover, newThisYear, photo, problem, go }: Props) {
    const page = useRef<HTMLDivElement>(null), sky = useRef<HTMLDivElement>(null);
    const [{ high, wide, room }, setSize] = useState({ high: 640, wide: 393, room: 0 });
    useLayoutEffect(() => {
      const fit = () => setSize({ high: page.current!.clientHeight, wide: page.current!.clientWidth, room: sky.current!.clientHeight });
      fit();
      const watch = new ResizeObserver(fit);
      watch.observe(page.current!); watch.observe(sky.current!);
      return () => watch.disconnect();
    }, []);
    const tiny = high < 470, small = high < 560;
    const countries = state.visited.length, landmarks = state.landmarks?.length ?? 0, done = badges.filter((b) => b.cur >= b.goal);
    const pinned = state.profile.pinned.map((id) => done.find((b) => b.id === id)).filter((b): b is Badge => !!b).slice(0, 3);
    const home = state.profile.home === 'us' ? 'USA' : state.profile.home ? nameOf(state.profile.home) : '';
    const goals = goalsOf(countries, landmarks, badges.find((b) => b.id === 'lm-all')?.goal ?? 250).slice(0, 2);
    const shown = tiny ? [...goals].sort((a, b) => b.now / b.of - a.now / a.of).slice(0, 1) : goals;
    const face = Math.round(Math.max(64, Math.min(104, room * 0.43)));
    const glass: ReactTypes.CSSProperties = { borderRadius: tiny ? 16 : 20 };
    const tile = (to: string, title: string, sub: string, icon: string) => (
      <button type="button" className="wf-glass" onClick={() => go(to)} style={{ ...glass, flex: 1, minHeight: 0, padding: tiny ? '0 10px' : '0 12px', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', color: t.ink, cursor: 'pointer' }}>
        <span style={{ width: tiny ? 30 : 38, height: tiny ? 30 : 38, borderRadius: 12, display: 'grid', placeItems: 'center', background: t.accent, color: t.accentInk, flexShrink: 0, boxShadow: `0 0 14px ${t.accent}66` }}><Icon d={icon} size={tiny ? 16 : 20} /></span>
        <span style={{ minWidth: 0 }}><span style={{ display: 'block', fontFamily: headingFont, fontSize: 15, fontWeight: 800 }}>{title}</span><span style={{ ...clip, display: 'block', fontSize: 12, color: t.muted }}>{sub}</span></span>
      </button>
    );
    return (
      <div ref={page} style={{ flex: 1, minHeight: 0, width: '100%', maxWidth: 560, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: tiny ? 8 : 10, position: 'relative' }}>
        {/* The globe reaches to both sides of the screen and fades out behind your name. */}
        <div style={{ position: 'absolute', left: -16, right: -16, top: -8 }}>
          {room > 0 && <Globe visited={state.visited} t={t} radius={Math.min(wide / 2 + 6, Math.max(120, room * 1.05))} height={room + 46} photo={{ y: room + 8 - face / 2, size: face }} onOpen={() => go('map')} />}
        </div>
        <div ref={sky} style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ position: 'relative', pointerEvents: 'auto', borderRadius: '50%', boxShadow: `0 0 0 3px ${t.accent}, 0 0 26px ${t.accent}80` }}>{photo(face)}</div>
        </div>
        <div style={{ position: 'relative', textAlign: 'center', pointerEvents: 'none' }}>
          <div style={{ ...clip, fontFamily: headingFont, fontSize: tiny ? 22 : 26, lineHeight: 1.2, fontWeight: 800, color: t.ink }}>{name}</div>
          <div style={{ ...clip, fontSize: 13, color: t.muted, marginTop: 2 }}>@{state.user?.handle}{home && ` · Home: ${home}`}{!tiny && <> · <b style={{ color: t.visited }}>{Math.round((countries / 195) * 100)}% of the world</b></>}</div>
          {state.profile.bio && <div style={{ ...clip, fontSize: 13, color: t.ink, marginTop: 3 }}>{state.profile.bio}</div>}
          {problem && <div role="alert" style={{ fontSize: 12, color: t.ink, marginTop: 3 }}>{problem}</div>}
          {pinned.length > 0 && !small && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 7 }}>
              {pinned.map((b) => <span key={b.id} style={{ ...clip, maxWidth: '33%', fontSize: 11, fontWeight: 700, color: t.ink, padding: '4px 11px', borderRadius: 999, border: `1px solid ${t.visited}`, background: t.surface }}>{b.name}</span>)}
            </div>
          )}
        </div>
        <div className="wf-glass" style={{ ...glass, display: 'flex', padding: tiny ? '6px 4px' : '10px 4px' }}>
          {([[countries, 'Countries'], [continents, 'Continents'], [landmarks, 'Landmarks'], [done.length, 'Badges']] as const).map(([n, label]) => (
            <div key={label} style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
              <div style={{ fontFamily: headingFont, fontSize: tiny ? 19 : 23, lineHeight: 1.15, fontWeight: 800, color: t.ink, fontVariantNumeric: 'tabular-nums' }}>{n}</div>
              <div style={{ fontSize: 11, color: t.muted }}>{label}</div>
            </div>
          ))}
        </div>
        {shown.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {shown.map((g) => (
            <button key={g.what} type="button" className="wf-glass" onClick={() => go('places')} aria-label={`${g.text}: ${g.now} of ${g.of}`}
              style={{ ...glass, height: tiny ? 44 : 54, padding: '0 13px', display: 'flex', alignItems: 'center', gap: 12, color: t.ink, textAlign: 'left', cursor: 'pointer' }}>
              <span style={{ width: 32, height: 32, borderRadius: 10, display: 'grid', placeItems: 'center', background: g.what === 'countries' ? GOLD : t.accent, color: g.what === 'countries' ? GOLD_INK : t.accentInk, flexShrink: 0 }}><Icon d={ICON[g.what]} size={17} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14, fontWeight: 700 }}>{g.text}<span style={{ fontSize: 12, lineHeight: '17px', fontWeight: 600, color: t.muted }}>{g.now} of {g.of}</span></span>
                <span style={{ display: 'block', height: 6, borderRadius: 3, background: t.line, marginTop: 6, overflow: 'hidden' }}><span style={{ display: 'block', width: `${(g.now / g.of) * 100}%`, height: '100%', borderRadius: 3, background: g.what === 'countries' ? GOLD : t.accent }} /></span>
              </span>
            </button>
          ))}
        </div>}
        <div style={{ display: 'flex', gap: 10, height: tiny ? 96 : small ? 112 : 142, flexShrink: 0 }}>
          <div style={{ flex: 1.25, minWidth: 0, display: 'flex' }}><PassportCard small cover={cover} name={name} stamps={countries} t={t} onOpen={() => go('passport')} /></div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: tiny ? 8 : 10 }}>
            {tile('awards', 'Awards', `${done.length} of ${badges.length}`, ICON.cup)}
            {tile('stats', 'Stats', newThisYear ? `${newThisYear} new this year` : 'All time', ICON.bars)}
          </div>
        </div>
      </div>
    );
  }
  return { Me, MeButtons };
}
const GOLD = '#FFC93C', GOLD_INK = '#2A1E00';
