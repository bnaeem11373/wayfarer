import { useRef, useState } from 'react';
import { useStore, setState, themeOf, countryName, SERIF, type Theme } from '../../lib/store';
import { feedback } from '../../lib/feedback';
import { COVERS, coverById, PassportCover } from './covers';
import { Stamp } from './Stamp';
import { FlipBook, CoverOpen, PageArt, type FlipControl } from './FlipBook';

const PER_PAGE = 6; // stamps per passport page (3 rows x 2)

export function PassportView() {
  const s = useStore(); const t = themeOf(s.theme);
  const name = s.user?.name ?? 'Traveler';
  const cover = coverById(s.profile.passportCover);
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [page, setPage] = useState(0);
  const [opening, setOpening] = useState(false);
  const flip = useRef<FlipControl | null>(null);

  // Stamps in the order you visited (earliest first), like a real passport
  const stamps = [...s.visited].sort((a, b) => (s.visitedAt?.[a] ?? 0) - (s.visitedAt?.[b] ?? 0));
  const pages = Math.max(1, Math.ceil(stamps.length / PER_PAGE));
  const p = Math.min(page, pages - 1);

  const choose = (id: string) => {
    setState(st => ({ ...st, profile: { ...st.profile, passportCover: id } }));
    feedback('success');
  };

  if (picking) return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '0 16px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <BackBtn t={t} onClick={() => setPicking(false)} label="Back to passport" />
        <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 800, color: t.ink }}>Choose a cover</div>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gridAutoRows: 'min-content', gap: 10, alignContent: 'start' }}>
        {COVERS.map(c => {
          const on = c.id === cover.id;
          return (
            <button key={c.id} onClick={() => choose(c.id)} aria-pressed={on} aria-label={`${c.name} cover`}
              style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <span style={{ borderRadius: 6, outline: on ? `2.5px solid ${t.visited}` : 'none', outlineOffset: 2, boxShadow: on ? `0 0 14px ${t.visited}` : 'none' }}>
                <PassportCover cover={c} name="" width={58} />
              </span>
              <span style={{ fontSize: 11, color: on ? t.visited : t.muted, fontWeight: on ? 700 : 500 }}>{c.name}</span>
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center' }}><PassportCover cover={cover} name={name} width={150} /></div>
      <button className="wf-glow" onClick={() => setPicking(false)} style={primary(t)}>Use {cover.name} cover</button>
    </div>
  );

  if (!open) return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '0 16px 12px' }}>
      <style>{`@keyframes wfPassIn{from{transform:rotateY(-25deg) scale(.92);opacity:0}to{transform:none;opacity:1}}`}</style>
      <button onClick={() => { if (!opening) setOpening(true); }} aria-label="Open passport" style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', animation: 'wfPassIn .5s ease-out both' }}>
        <CoverOpen opening={opening} onOpened={() => { setOpening(false); setOpen(true); }}>
          <PassportCover cover={cover} name={name} width={230} />
        </CoverOpen>
      </button>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 800, color: t.ink }}>{stamps.length} {stamps.length === 1 ? 'stamp' : 'stamps'}</div>
        <div style={{ fontSize: 13, color: t.muted }}>Tap the passport to open it</div>
      </div>
      <div style={{ display: 'flex', gap: 8, width: '100%' }}>
        <button onClick={() => setPicking(true)} style={{ ...ghost(t), flex: 1 }}>Change cover</button>
        <button className="wf-glow" onClick={() => { if (!opening) setOpening(true); }} style={{ ...primary(t), flex: 1 }}>Open passport</button>
      </div>
    </div>
  );

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '0 16px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <BackBtn t={t} onClick={() => setOpen(false)} label="Close passport" />
        <div style={{ flex: 1, fontFamily: SERIF, fontSize: 18, fontWeight: 800, color: t.ink }}>Visas & entries</div>
        <span style={{ fontSize: 12, color: t.muted }}>Page {p + 1} of {pages} · swipe to turn</span>
      </div>
      <FlipBook page={p} pages={pages} control={flip} onPage={n => { setPage(n); }} render={n => (
        <PassportPage n={n} stamps={stamps.slice(n * PER_PAGE, n * PER_PAGE + PER_PAGE)} empty={stamps.length === 0} dates={s.visitedAt ?? {}} />
      )} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button disabled={p === 0} onClick={() => { flip.current?.go(-1); }} style={{ ...ghost(t), flex: 1, opacity: p === 0 ? 0.4 : 1 }}>Previous page</button>
        <button disabled={p >= pages - 1} onClick={() => { flip.current?.go(1); }} style={{ ...ghost(t), flex: 1, opacity: p >= pages - 1 ? 0.4 : 1 }}>Next page</button>
      </div>
    </div>
  );
}

/** One passport page with its stamps. */
function PassportPage({ n, stamps, empty, dates }: { n: number; stamps: string[]; empty: boolean; dates: Record<string, number> }) {
  return (
    <div style={{ position: 'absolute', inset: 0, borderRadius: 14, overflow: 'hidden', background: '#F4EEDC', boxShadow: 'inset 0 0 0 1px #D9CFB2, 0 10px 26px rgba(0,0,0,.35)' }}>
      <PageArt />
      {/* Binding edge */}
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 10, background: 'linear-gradient(90deg, rgba(0,0,0,.14), rgba(0,0,0,0))' }} />
      <div style={{ position: 'absolute', top: 8, left: 16, right: 12, display: 'flex', justifyContent: 'space-between', fontSize: 9, fontWeight: 700, letterSpacing: '0.14em', color: '#8C7F5E' }}>
        <span>VISAS</span><span>{String(n * 2 + 3).padStart(2, '0')}</span>
      </div>
      {empty ? (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24, color: '#6B6046', fontSize: 14 }}>
          No stamps yet. Mark a country as Traveled and its stamp lands here.
        </div>
      ) : (
        <div style={{ position: 'absolute', inset: '26px 8px 8px 14px', display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: 'repeat(3, 1fr)', placeItems: 'center' }}>
          {stamps.map((c, i) => (
            <div key={c} title={countryName(c)} style={{ display: 'grid', placeItems: 'center', transform: `translate(${(i % 2 ? -1 : 1) * ((c.charCodeAt(0) % 9) - 4)}px, ${(c.charCodeAt(1) % 9) - 4}px)` }}>
              <Stamp code={c} date={dates[c]} size={112} kind={i % 3 === 2 ? 'exit' : 'entry'} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
const BackBtn = ({ t, onClick, label }: { t: Theme; onClick: () => void; label: string }) => (
  <button onClick={onClick} aria-label={label} style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
  </button>
);
const primary = (t: Theme): React.CSSProperties => ({ height: 46, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 15, fontWeight: 700, cursor: 'pointer' });
const ghost = (t: Theme): React.CSSProperties => ({ height: 44, borderRadius: 12, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, fontSize: 14, fontWeight: 600, cursor: 'pointer' });
