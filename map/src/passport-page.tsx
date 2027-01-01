/** The ID page of the passport, and the window to crop its photo. */
import type * as ReactTypes from 'react';
import type { AppTheme } from './palettes';
import { homeOf, readPlan, whoIs } from './plan';

interface Profile { home?: string; avatar?: string | null; passportNote?: string; passportPhoto?: string | null; passportOrigin?: string; passportCitizen?: string }
interface Mine { user?: { handle?: string } | null; profile: Profile; visited: string[]; landmarks?: string[] }
export interface Friend extends Profile { handle?: string; countries?: string[]; landmarks?: string[] }
interface Props { mine?: Mine; friend?: Friend; name: string; cities: number; achievements: number; onPhoto?(file: File): void }

interface Deps {
  React: typeof ReactTypes;
  headingFont: string;
  countries: { code: string; name: string }[];
  Lines: ReactTypes.ComponentType;
  PhotoButton: ReactTypes.ComponentType<{ ariaLabel: string; onFiles(files: File[]): void; onPointerDown(e: ReactTypes.PointerEvent): void; style: ReactTypes.CSSProperties; children: ReactTypes.ReactNode }>;
  setStore(change: (state: any) => any): void;
  sound(name: string): void;
  /** Opens a photo in any format the phone knows, upright. */
  readPhoto(file: File): Promise<{ img: HTMLImageElement; url: string }>;
  /** Puts a photo on the account and gives its address, or nothing for a guest. */
  keepPhoto(data: string): Promise<string | null>;
  dropPhoto(url: string): Promise<void>;
}

// ---- The made-up number and codes ----
/** The same made-up number every time for the same handle. */
export function numberOf(handle: string) {
  let h = 2166136261;
  for (const c of handle.toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return `S${String((h >>> 0) % 1e7).padStart(7, '0')}`;
}
/** Code 39: five bars and four gaps per sign, w for a wide one. */
const CODE39: Record<string, string> = {
  0: 'nnnwwnwnn', 1: 'wnnwnnnnw', 2: 'nnwwnnnnw', 3: 'wnwwnnnnn', 4: 'nnnwwnnnw', 5: 'wnnwwnnnn', 6: 'nnwwwnnnn', 7: 'nnnwnnwnw', 8: 'wnnwnnwnn', 9: 'nnwwnnwnn', S: 'nnwnnnwwn', '*': 'nwnnwnwnn',
};
export function barsOf(text: string) {
  const bars: [x: number, width: number][] = [];
  let x = 0;
  for (const sign of `*${text}*`) {
    [...CODE39[sign]].forEach((w, i) => { const width = w === 'w' ? 2.5 : 1; if (i % 2 === 0) bars.push([x, width]); x += width; });
    x += 1;
  }
  return { bars, width: x - 1 };
}
const LINE = 44;
const letters = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '<').replace(/^<|<$/g, '');
/** The two coded lines. They only look the part: the issuer is Safarpolis, and the numbers at the end are your totals. */
export function codeLines(name: string, handle: string, number: string, citizen: string, countries: number, landmarks: number) {
  const words = letters(name) || letters(handle) || 'TRAVELER', cut = words.lastIndexOf('<');
  const who = cut > 0 ? `${words.slice(cut + 1)}<<${words.slice(0, cut)}` : words;
  const fill = (s: string, end = '') => s.slice(0, LINE - end.length).padEnd(LINE - end.length, '<') + end;
  let land = letters(citizen) || 'WORLD';
  if (land.length > 20) land = land.slice(0, 21).replace(/<[^<]*$/, '').replace(/<(OF|THE|AND)$/, '');
  return [fill(`P<SAFAR<${who}`), fill(`${number}<<${land}<<`, `C${String(countries).padStart(3, '0')}<L${String(landmarks).padStart(3, '0')}<<`)];
}

const RATIO = 1.25, OUT = 360; // the photo is 4 wide, 5 high
const clip: ReactTypes.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const SOFT = 'var(--pp-soft)', INK = 'var(--pp-ink)';

export function makeIdPage({ React, headingFont, countries, Lines, PhotoButton, setStore, sound, dropPhoto }: Deps) {
  const { useLayoutEffect, useRef, useState } = React;
  const nameOf = (code?: string) => countries.find((c) => c.code === code)?.name;
  const save = (change: Profile) => setStore((s) => ({ ...s, profile: { ...s.profile, ...change } }));
  /** The page turns when you swipe it, so what you can use on it keeps the touch for itself. */
  const keep = (e: ReactTypes.PointerEvent) => e.stopPropagation();
  const label: ReactTypes.CSSProperties = { fontSize: 9, lineHeight: '11px', fontWeight: 700, letterSpacing: '0.08em', color: SOFT, ...clip };
  /** Long names get smaller letters instead of a cut. */
  const sizeOf = (name = '') => (name.length > 27 ? 11 : name.length > 20 ? 12 : 14);
  const value: ReactTypes.CSSProperties = { fontSize: 14, lineHeight: '18px', fontWeight: 700, color: INK, ...clip };

  function Field({ title, children }: { title: string; children: ReactTypes.ReactNode }) {
    return <div style={{ minWidth: 0 }}><div style={label}>{title}</div><div style={value}>{children}</div></div>;
  }
  function CountryField({ title, code, onPick }: { title: string; code?: string; onPick?(code: string): void }) {
    const name = nameOf(code);
    if (!onPick) return <Field title={title.toUpperCase()}><span style={{ fontSize: sizeOf(name) }}>{name ?? '–'}</span></Field>;
    return (
      <label className="pp-pick" onPointerDown={keep} style={{ position: 'relative', display: 'block', minWidth: 0, borderRadius: 4, cursor: 'pointer' }}>
        <div style={label}>{title.toUpperCase()}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ ...value, fontSize: sizeOf(name), color: name ? INK : SOFT, fontWeight: name ? 700 : 600 }}>{name ?? 'Choose a country'}</span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={SOFT} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden><path d="M6 9l6 6 6-6" /></svg>
        </div>
        <select aria-label={title} value={name ? code : ''} onChange={(e) => { onPick(e.target.value); sound('tap'); }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, fontSize: 16, cursor: 'pointer' }}>
          <option value="">Not shown</option>
          {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </label>
    );
  }

  return function IdPage({ mine, friend, name, cities, achievements, onPhoto }: Props) {
    const page = useRef<HTMLDivElement>(null);
    const [{ height, width }, setSize] = useState({ height: 540, width: 358 });
    useLayoutEffect(() => {
      const el = page.current!, fit = () => setSize({ height: el.clientHeight, width: el.clientWidth });
      fit();
      const watch = new ResizeObserver(fit);
      watch.observe(el);
      return () => watch.disconnect();
    }, []);
    const low = height < 450, wide = width > 640;
    const p: Profile = mine?.profile ?? friend ?? {}, handle = mine?.user?.handle ?? friend?.handle ?? '', edit = !!mine;
    // Home is where you live, so it is not a country you traveled to.
    const home = mine ? homeOf(mine, readPlan(whoIs(mine)))?.key : friend?.home;
    const traveled = (mine?.visited ?? friend?.countries ?? []).filter((c) => c !== home).length, landmarks = (mine?.landmarks ?? friend?.landmarks ?? []).length;
    const number = numberOf(handle || name), code = barsOf(number), coded = codeLines(name, handle, number, nameOf(p.passportCitizen) ?? '', traveled, landmarks);
    const photo = p.passportPhoto || p.avatar, photoH = low ? 126 : Math.min(wide ? 220 : 190, Math.round(height * 0.29) + (wide ? 24 : 0)), photoW = Math.round(photoH / RATIO);

    const frame: ReactTypes.CSSProperties = { display: 'block', position: 'relative', width: photoW, height: photoH, borderRadius: 7, overflow: 'hidden', background: 'rgba(255,255,255,.45)', boxShadow: 'inset 0 0 0 1px var(--pp-edge)' };
    const picture = (
      <span style={frame}>
        {photo ? <img src={photo} alt={`Passport photo of ${name}`} draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: 'saturate(.82) contrast(1.03)' }} />
          : <svg viewBox="0 0 80 100" width="100%" height="100%" fill={SOFT} opacity=".38" aria-hidden><circle cx="40" cy="39" r="15" /><path d="M11 100c0-22 11-36 29-36s29 14 29 36z" /></svg>}
        {/* The seal a real passport prints over the corner of its photo */}
        <svg viewBox="0 0 60 60" width={photoW * 0.56} height={photoW * 0.56} fill="none" stroke="var(--pp-paper)" strokeWidth="1.1" opacity={photo ? 0.62 : 0.9} style={{ position: 'absolute', right: -photoW * 0.14, top: -photoW * 0.14 }} aria-hidden>
          <circle cx="30" cy="30" r="27" /><circle cx="30" cy="30" r="20" /><ellipse cx="30" cy="30" rx="9" ry="20" /><path d="M10 30h40M13 20h34M13 40h34M30 10v40" />
        </svg>
        {edit && <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '4px 2px', background: 'rgba(20,18,12,.66)', color: '#FFF', fontSize: 11, lineHeight: '13px', fontWeight: 700, textAlign: 'center' }}>{p.passportPhoto ? 'Change' : 'Add ID photo'}</span>}
      </span>
    );
    const total = (title: string, count: number, short = title) => (
      <div aria-label={`${title}: ${count}`} role="group" style={{ minWidth: 0, background: 'rgba(255,255,255,.42)', borderRadius: 8, padding: low ? '5px 6px' : '8px 10px' }}>
        <div style={{ fontFamily: headingFont, fontSize: low ? 17 : 22, lineHeight: 1, fontWeight: 800, color: INK }}>{count}</div>
        <div style={{ ...label, letterSpacing: low ? 0 : '0.08em', marginTop: 3 }}>{(low ? short : title).toUpperCase()}</div>
      </div>
    );

    return (
      <div ref={page} style={{ position: 'absolute', inset: 0, borderRadius: 14, overflow: 'hidden', background: 'var(--pp-paper)', boxShadow: 'inset 0 0 0 1px var(--pp-edge), 0 10px 26px rgba(0,0,0,.35)' }}>
        <style>{'.pp-pick:focus-within{outline:2px solid var(--pp-ink);outline-offset:2px}'}</style>
        <Lines />
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 10, background: 'linear-gradient(90deg, rgba(0,0,0,.14), rgba(0,0,0,0))' }} />
        <div style={{ position: 'absolute', inset: 0, padding: '8px 14px 0 18px', display: 'flex', flexDirection: 'column', gap: low ? 7 : 11 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, lineHeight: '11px', fontWeight: 700, letterSpacing: '0.14em', color: SOFT }}><span>SAFARPOLIS PASSPORT</span><span>01</span></div>

          <div style={{ display: 'flex', gap: 14 }}>
            <div onPointerDown={keep} style={{ position: 'relative', flexShrink: 0, width: photoW, height: photoH }}>
              {edit ? <PhotoButton ariaLabel={p.passportPhoto ? 'Change ID photo' : 'Add ID photo'} onPointerDown={keep} onFiles={(files) => { if (files[0]) onPhoto?.(files[0]); }} style={{ cursor: 'pointer', display: 'block' }}>{picture}</PhotoButton> : picture}
              {edit && p.passportPhoto && (
                <button type="button" aria-label="Remove ID photo" onPointerDown={keep} onClick={() => { const old = p.passportPhoto!; save({ passportPhoto: null }); sound('tap'); dropPhoto(old).catch(() => {}); }}
                  style={{ position: 'absolute', zIndex: 3, left: -8, top: -8, width: 36, height: 36, padding: 0, border: 0, background: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
                  <span style={{ width: 22, height: 22, borderRadius: 11, background: 'rgba(20,18,12,.78)', color: '#FFF', display: 'grid', placeItems: 'center' }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></span>
                </button>
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', maxWidth: 420 }}>
              <div style={{ fontFamily: headingFont, fontSize: low ? 17 : 20, lineHeight: low ? '20px' : '24px', fontWeight: 800, color: INK, ...clip }}>{name}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <Field title="HANDLE">{handle ? `@${handle}` : '–'}</Field>
                <Field title="PASSPORT NO.">{number}</Field>
              </div>
              <CountryField title="Country of origin" code={p.passportOrigin} onPick={edit ? (c) => save({ passportOrigin: c }) : undefined} />
              <CountryField title="Citizen of" code={p.passportCitizen} onPick={edit ? (c) => save({ passportCitizen: c }) : undefined} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: wide ? 'repeat(4, 1fr)' : low ? '1.25fr 1.15fr .8fr .8fr' : '1fr 1fr', gap: low ? 6 : 8 }}>
            {total('Countries traveled', traveled, 'Countries')}{total('Landmarks', landmarks)}{total('Cities', cities)}{total('Achievements', achievements, 'Awards')}
          </div>

          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            {edit ? <textarea aria-label="Notes, optional" value={p.passportNote ?? ''} maxLength={160} placeholder={low ? 'Notes, if you like' : 'Notes. Add anything you want, or leave it blank.'} onPointerDown={keep}
              onChange={(e) => save({ passportNote: e.target.value.slice(0, 160) })}
              style={{ flex: 1, minHeight: 0, maxHeight: 96, width: '100%', boxSizing: 'border-box', resize: 'none', border: '1px dashed var(--pp-edge)', borderRadius: 8, background: 'transparent', color: INK, fontSize: 16, lineHeight: 1.35, padding: low ? '5px 8px' : 8, fontFamily: 'inherit', userSelect: 'text' }} />
              : p.passportNote && <div style={{ fontSize: 13, lineHeight: 1.35, color: INK, overflow: 'hidden' }}>{p.passportNote}</div>}
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 14 }}>
            <svg viewBox={`0 0 ${code.width} 30`} preserveAspectRatio="none" width={wide ? 260 : '62%'} height={low ? 26 : 38} shapeRendering="crispEdges" style={{ display: 'block', color: INK }} role="img" aria-label={`Barcode ${number}`}>
              {code.bars.map(([x, w]) => <rect key={x} x={x} y="0" width={w} height="30" fill="currentColor" />)}
            </svg>
            <div style={{ fontSize: 9, lineHeight: '12px', fontWeight: 600, color: SOFT, textAlign: 'right' }}>Souvenir only.<br />Not a travel document.</div>
          </div>

          <div aria-hidden style={{ margin: '0 -14px 0 -18px', padding: low ? '5px 14px 6px 18px' : '8px 14px 10px 18px', background: 'rgba(255,255,255,.42)', borderTop: '1px solid var(--pp-edge)' }}>
            <svg viewBox="0 0 440 42" width="100%" style={{ display: 'block', maxWidth: 560, color: INK }}>
              {coded.map((text, i) => <text key={i} x="0" y={15 + i * 22} textLength="440" lengthAdjust="spacingAndGlyphs" fontSize="16.5" fontWeight="600" fill="currentColor" fontFamily="ui-monospace, 'SF Mono', Menlo, Consolas, monospace">{text}</text>)}
            </svg>
          </div>
        </div>
      </div>
    );
  };
}

export function makeIdPhoto({ React, headingFont, setStore, sound, readPhoto, keepPhoto, dropPhoto }: Deps) {
  const { useEffect, useRef, useState } = React;
  const W = 232, H = W * RATIO;
  const FAILED = 'That photo could not be read. Try another one.';
  return function IdPhoto({ file, old, t, onDone }: { file: File; old?: string | null; t: AppTheme & { danger?: string }; onDone(): void }) {
    const [img, setImg] = useState<HTMLImageElement | null>(null), [problem, setProblem] = useState(''), [busy, setBusy] = useState(false);
    const [zoom, setZoom] = useState(1), [at, setAt] = useState({ x: 0, y: 0 });
    const hold = useRef<{ id: number; x: number; y: number; from: { x: number; y: number } } | null>(null);
    useEffect(() => {
      let gone = false, url = '';
      readPhoto(file).then((r) => { if (gone) URL.revokeObjectURL(r.url); else { url = r.url; setImg(r.img); } }).catch(() => { if (!gone) setProblem(FAILED); });
      return () => { gone = true; if (url) URL.revokeObjectURL(url); };
    }, [file]);
    const scale = (z: number) => (img ? Math.max(W / img.width, H / img.height) * z : 1);
    const inside = (x: number, y: number, z: number) => {
      const mx = (img!.width * scale(z) - W) / 2, my = (img!.height * scale(z) - H) / 2;
      return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
    };
    const k = scale(zoom), left = img ? (W - img.width * k) / 2 + at.x : 0, top = img ? (H - img.height * k) / 2 + at.y : 0;
    const use = async () => {
      if (!img || busy) return;
      setBusy(true); setProblem('');
      try {
        const page = document.createElement('canvas');
        page.width = OUT; page.height = OUT * RATIO;
        page.getContext('2d')!.drawImage(img, -left / k, -top / k, W / k, H / k, 0, 0, page.width, page.height);
        const data = page.toDataURL('image/jpeg', 0.86);
        if (!data.startsWith('data:image/jpeg') || data.length < 800) throw new Error('empty photo');
        const url = (await keepPhoto(data)) || data;
        setStore((s) => ({ ...s, profile: { ...s.profile, passportPhoto: url } }));
        if (old) dropPhoto(old).catch(() => {});
        sound('success');
        onDone();
      } catch { setProblem('That photo could not be saved. Try another one.'); setBusy(false); }
    };
    const button: ReactTypes.CSSProperties = { height: 46, borderRadius: 14, fontSize: 15, cursor: 'pointer' };
    return (
      <div role="dialog" aria-modal="true" aria-label="ID photo" style={{ position: 'fixed', inset: 0, zIndex: 80, background: t.bg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
        <div style={{ fontFamily: headingFont, fontSize: 22, fontWeight: 800, color: t.ink }}>ID photo</div>
        {img ? (
          <>
            <div onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: at }; }}
              onPointerMove={(e) => { const h = hold.current; if (h?.id === e.pointerId) setAt(inside(h.from.x + e.clientX - h.x, h.from.y + e.clientY - h.y, zoom)); }}
              onPointerUp={() => { hold.current = null; }} onPointerCancel={() => { hold.current = null; }}
              style={{ width: W, height: H, position: 'relative', overflow: 'hidden', borderRadius: 14, touchAction: 'none', cursor: 'grab', boxShadow: `0 0 0 3px ${t.accent}, 0 0 0 10px ${t.surface}` }}>
              <img src={img.src} alt="" draggable={false} style={{ position: 'absolute', width: img.width * k, height: img.height * k, left, top, maxWidth: 'none', pointerEvents: 'none', userSelect: 'none' }} />
              {/* Where the face goes */}
              <svg viewBox="0 0 80 100" width="100%" height="100%" fill="none" stroke="#FFF" strokeWidth=".7" strokeDasharray="2.4 2" opacity=".75" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden><ellipse cx="40" cy="43" rx="19" ry="25" /></svg>
            </div>
            <label style={{ width: 280, display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: t.muted }}>Zoom
              <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => { const z = Number(e.target.value); setZoom(z); setAt((a) => inside(a.x, a.y, z)); }} style={{ flex: 1 }} />
            </label>
            <div style={{ fontSize: 12, color: t.muted }}>Drag to move the photo. Your profile picture stays the same.</div>
          </>
        ) : !problem && <div style={{ color: t.muted, fontSize: 14 }}>Loading…</div>}
        {problem && <div role="alert" style={{ fontSize: 13, color: t.danger ?? t.ink, textAlign: 'center' }}>{problem}</div>}
        <div style={{ display: 'flex', gap: 8, width: 280 }}>
          <button type="button" onClick={onDone} style={{ ...button, flex: 1, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontWeight: 600 }}>Cancel</button>
          <button type="button" className="wf-glow" disabled={!img || busy} onClick={use} style={{ ...button, flex: 2, border: 0, background: t.accent, color: t.accentInk, fontWeight: 700, opacity: img && !busy ? 1 : 0.5 }}>{busy ? 'Saving…' : 'Use photo'}</button>
        </div>
      </div>
    );
  };
}
