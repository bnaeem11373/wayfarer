/** What you see over the globe while your trips play back, and the panel to share the video at the end. */
import type * as ReactTypes from 'react';
import type { AppTheme } from './palettes';
import { monthName, type Stop } from './trips';
import { needsRow, Recorder, videoType, type Titles } from './video';
import type { WorldMap } from './worldmap';

interface Props {
  t: AppTheme;
  map: WorldMap;
  stops: Stop[];
  /** The name of the video. It stays at the top right. */
  title: string;
  /** What the film ends on. */
  end: Stop;
  /** Whether the month of each trip is shown. */
  dates: boolean;
  visited: string[];
  /** For the corner of the video, such as @ali. */
  name: string;
  miles: boolean;
  nameOf(key: string): string;
  continentOf(key: string): string | undefined;
  save(name: string, file: Blob): Promise<void>;
  sound(name: string): void;
  headingFont: string;
  onEdit(): void;
  onClose(): void;
}

const many = (n: number, one: string, more: string): [string, string] => [n.toLocaleString('en-US'), n === 1 ? one : more];

export function makeReplay(React: typeof ReactTypes) {
  const { useEffect, useMemo, useRef, useState } = React;
  return function Replay(p: Props) {
    const { t, stops } = p;
    const [at, setAt] = useState({ index: 0, km: 0 });
    const [next, setNext] = useState(0);
    const [phase, setPhase] = useState<'fly' | 'finale' | 'done'>('fly');
    const [video, setVideo] = useState<File | null>(null);
    const [note, setNote] = useState('');
    const [round, setRound] = useState(0);

    const been = new Set(stops.slice(0, at.index + 1).map((s) => s.key).filter((k) => p.visited.includes(k)));
    const lands = new Set([...been].map(p.continentOf).filter((c) => c && c !== 'World'));
    const stop = stops[Math.min(next, stops.length - 1)];
    const finale = phase !== 'fly';
    const distance = Math.round(at.km * (p.miles ? 0.621371 : 1));
    const placeOf = (s: Stop) => s.city ?? p.nameOf(s.key);
    /** The small line above the place. */
    const above = (s: Stop, i: number) => (s.home ? '' : [s.city && p.nameOf(s.key), p.dates && monthName(s.month, 'long')].filter(Boolean).join(' · '))
      || (i === 0 ? 'Takeoff from' : s.home ? 'Back home' : 'Next stop');
    const row = useMemo(() => needsRow(p.title, stops.map(above)), [stops, p.title]);
    const land = `${lands.size} ${lands.size === 1 ? 'continent' : 'continents'}`, [count, label] = many(been.size, 'country', 'countries');
    const titles: Titles = {
      title: p.title, row,
      // The film ends on home. Without a name for the video there is room for a closing line.
      place: !finale ? placeOf(stop) : p.title ? placeOf(p.end) : 'My travels',
      date: !finale ? above(stop, Math.min(next, stops.length - 1)) : !p.title ? land : p.end.home ? 'Home' : 'Last stop',
      left: [count, finale && p.title ? `${label} · ${land}` : label],
      right: [distance.toLocaleString('en-US'), p.miles ? 'miles flown' : 'km flown'],
      progress: finale ? 1 : (at.index + 1) / (stops.length + 1),
      name: p.name,
      finale,
    };
    const latest = useRef(titles);
    latest.current = titles;

    useEffect(() => {
      let gone = false, over = false;
      const type = videoType();
      let tape: Recorder | null = null;
      setAt({ index: 0, km: 0 }); setNext(0); setPhase('fly'); setVideo(null);
      const film = p.map.play({
        stops, visited: p.visited, end: p.end, opening: 1500,
        onLeave: (index) => { if (!gone) setNext(index); },
        onStop: (index, km) => { if (!gone) { setAt({ index, km }); if (index) p.sound('tap'); } },
        onFinale: () => { if (!gone) { setPhase('finale'); p.sound('success'); } },
        onEnd: () => {
          over = true;
          if (gone) return;
          setPhase('done');
          tape?.finish(p.title).then((file) => { if (!gone) setVideo(file); });
        },
        onFrame: (globe, route, ring) => {
          if (over || !type) return;
          try { (tape ??= new Recorder(t, type)).frame(globe, route, latest.current, ring); } catch (error) { console.error('The video could not be made', error); over = true; }
        },
      });
      return () => { gone = true; if (!over) tape?.cancel(); film.stop(); };
    }, [round]);

    const share = async () => {
      if (!video) return;
      try {
        if (navigator.canShare?.({ files: [video] })) { await navigator.share({ files: [video], title: p.title || 'My travels' }); return; }
      } catch (error) { if ((error as Error).name === 'AbortError') return; }
      try { await p.save(video.name, video); setNote('Video saved'); } catch { setNote('Could not save the video'); }
    };

    const big: ReactTypes.CSSProperties = { fontFamily: p.headingFont, fontSize: 30, fontWeight: 800, lineHeight: 1.1, color: t.ink, fontVariantNumeric: 'tabular-nums' };
    const button = (main: boolean): ReactTypes.CSSProperties => ({
      flex: 1, height: 44, borderRadius: 12, border: `1px solid ${main ? t.accent : t.line}`, background: main ? t.accent : t.surface, color: main ? t.accentInk : t.ink, fontSize: 14, fontWeight: 700, cursor: 'pointer',
    });
    return (
      <div role="dialog" aria-label="Trip replay" style={{ position: 'absolute', inset: 0, zIndex: 6, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', pointerEvents: 'none' }}>
        <div style={{ padding: '10px 16px 34px', display: 'flex', gap: 12, background: `linear-gradient(${t.bg}, ${t.bg}d9 55%, transparent)` }}>
          <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
            {p.title && <div style={{ ...big, fontSize: Math.min(16, 560 / p.title.length), lineHeight: '18px', textAlign: 'right', whiteSpace: 'nowrap', ...(row ? { marginBottom: 4 } : { position: 'absolute', right: 0, top: 0 }) }}>{p.title}</div>}
            <div aria-live="polite">
              <div style={{ fontSize: 14, lineHeight: '18px', fontWeight: 700, color: t.visited, minHeight: 18 }}>{titles.date}</div>
              <div style={{ ...big, fontSize: Math.min(30, 520 / titles.place.length), lineHeight: '33px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{titles.place}</div>
            </div>
          </div>
          <button onClick={p.onClose} aria-label="Close replay" style={{ pointerEvents: 'auto', width: 40, height: 40, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 22, lineHeight: 1, cursor: 'pointer', flexShrink: 0 }}>×</button>
        </div>
        <div style={{ padding: '40px 16px 14px', background: `linear-gradient(transparent, ${t.bg}d9 45%, ${t.bg})`, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            {[titles.left, titles.right].map(([n, label], i) => (
              <div key={label} style={{ textAlign: i ? 'right' : 'left' }}><div style={big}>{n}</div><div style={{ fontSize: 13, color: t.muted }}>{label}</div></div>
            ))}
          </div>
          <div style={{ height: 3, borderRadius: 2, background: t.line }}><div style={{ height: 3, borderRadius: 2, background: t.visited, width: `${titles.progress * 100}%`, transition: 'width 300ms' }} /></div>
          {phase === 'done' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, pointerEvents: 'auto' }}>
              {videoType() && <button onClick={share} disabled={!video} style={{ ...button(true), flex: '1 0 100%', opacity: video ? 1 : 0.6 }}>{note || (video ? 'Share video' : 'Making video…')}</button>}
              <button onClick={() => { setNote(''); setRound((n) => n + 1); }} style={button(false)}>Watch again</button>
              <button onClick={p.onEdit} style={button(false)}>Change order</button>
              <button onClick={p.onClose} style={{ ...button(false), flex: 0.7 }}>Done</button>
            </div>
          )}
        </div>
      </div>
    );
  };
}
