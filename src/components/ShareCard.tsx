import { useEffect, useState } from 'react';
import { useStore, themeOf, continentOf, countryName, SERIF, type Theme } from '../lib/store';
import { downloadFile } from '../lib/download';
import { badges, unlocked } from '../lib/badges';
import { coverById } from './passport/covers';
import { feedback } from '../lib/feedback';
import { features, keyOf } from './games/geo';

type Kind = 'travel' | 'passport' | 'year';
const W = 1080, H = 1350; // 4:5 portrait, good for Instagram and stories

/** Draw a share card onto a canvas and return it as a PNG blob. */
async function drawCard(kind: Kind, s: ReturnType<typeof useStore>, t: Theme): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  const name = s.user?.name ?? 'Traveler';
  const v = s.visited.length;
  const conts = new Set(s.visited.map(continentOf).filter(k => k && k !== 'World')).size;
  const cover = coverById(s.profile.passportCover);
  const year = new Date().getFullYear();
  const thisYear = s.visited.filter(k => s.visitedAt?.[k] && new Date(s.visitedAt[k]).getFullYear() === year);
  const font = (w: number, px: number) => `${w} ${px}px ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif`;

  // Background
  const bg = kind === 'passport' ? cover.bg : t.bg;
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W * 0.75, H * 0.2, 50, W * 0.75, H * 0.2, 900);
  glow.addColorStop(0, `${kind === 'passport' ? cover.foil : t.accent}55`); glow.addColorStop(1, 'transparent');
  x.fillStyle = glow; x.fillRect(0, 0, W, H);

  // World map silhouette with your countries lit up
  const mapY = kind === 'year' ? 520 : 470, mapH = 430;
  const lit = new Set(kind === 'year' ? thisYear : s.visited);
  const px = (lon: number) => 60 + ((lon + 180) / 360) * (W - 120);
  const py = (lat: number) => mapY + ((85 - Math.max(-60, Math.min(85, lat))) / 145) * mapH;
  for (const f of features()) {
    const k = keyOf(f), g = f.geometry; if (!g) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    x.beginPath();
    for (const p of polys) {
      const r = p[0]; if (!r?.length) continue;
      let prev = r[0][0];
      x.moveTo(px(r[0][0]), py(r[0][1]));
      for (const [lo, la] of r) { if (Math.abs(lo - prev) > 180) x.moveTo(px(lo), py(la)); else x.lineTo(px(lo), py(la)); prev = lo; }
      x.closePath();
    }
    const on = lit.has(k);
    x.fillStyle = on ? (kind === 'passport' ? cover.foil : t.visited) : (kind === 'passport' ? '#FFFFFF22' : t.land);
    if (on) { x.shadowColor = kind === 'passport' ? cover.foil : t.visited; x.shadowBlur = 18; }
    x.fill(); x.shadowBlur = 0;
  }

  // Header
  x.fillStyle = kind === 'passport' ? cover.foil : t.visited;
  x.font = font(800, 34); x.fillText(kind === 'passport' ? 'MY PASSPORT' : kind === 'year' ? `${year} IN TRAVEL` : 'MY TRAVELS', 80, 130);
  x.fillStyle = kind === 'passport' ? '#FFF8E7' : t.ink;
  x.font = font(800, 92); x.fillText(name.split(' ')[0], 80, 230);

  // Big stats row
  const stats: [string, string][] = kind === 'year'
    ? [[String(thisYear.length), thisYear.length === 1 ? 'new country' : 'new countries'], [String(new Set(thisYear.map(continentOf)).size), 'continents'], [String(v), 'all-time']]
    : [[String(v), v === 1 ? 'country' : 'countries'], [String(conts), 'continents'], [`${Math.round((v / 195) * 100)}%`, 'of the world']];
  stats.forEach(([n, l], i) => {
    const sx = 80 + i * 320;
    x.fillStyle = kind === 'passport' ? '#FFF8E7' : t.ink; x.font = font(900, 110); x.fillText(n, sx, 390);
    x.fillStyle = kind === 'passport' ? '#E9DFC6' : t.muted; x.font = font(600, 32); x.fillText(l, sx, 435);
  });

  // Country chips (most recent)
  const list = (kind === 'year' ? thisYear : [...s.visited].sort((a, b) => (s.visitedAt?.[b] ?? 0) - (s.visitedAt?.[a] ?? 0))).slice(0, 10);
  let cx = 80, cy = mapY + mapH + 80;
  x.font = font(700, 32);
  for (const k of list) {
    const label = countryName(k), w = x.measureText(label).width + 48;
    if (cx + w > W - 80) { cx = 80; cy += 72; }
    if (cy > H - 200) break;
    x.fillStyle = kind === 'passport' ? `${cover.foil}33` : `${t.visited}33`;
    roundRect(x, cx, cy - 40, w, 56, 28); x.fill();
    x.fillStyle = kind === 'passport' ? '#FFF8E7' : t.ink; x.fillText(label, cx + 24, cy);
    cx += w + 14;
  }
  if (list.length === 0) { x.fillStyle = t.muted; x.font = font(600, 34); x.fillText('Just getting started', 80, cy); }

  // Badges line + footer
  const b = badges(s).filter(unlocked).length;
  x.fillStyle = kind === 'passport' ? '#E9DFC6' : t.muted; x.font = font(600, 30);
  x.fillText(`${b} badges · ${(s.landmarks ?? []).length} landmarks`, 80, H - 110);
  x.fillStyle = kind === 'passport' ? cover.foil : t.accent; x.font = font(800, 34);
  x.fillText('Wayfarer', 80, H - 60);
  x.fillStyle = kind === 'passport' ? '#E9DFC6' : t.muted; x.font = font(600, 28);
  x.fillText(`@${s.user?.handle ?? ''}`, W - 80 - x.measureText(`@${s.user?.handle ?? ''}`).width, H - 60);

  return await new Promise<Blob>((res, rej) => c.toBlob(bl => (bl ? res(bl) : rej(new Error('Could not create the image'))), 'image/png'));
}
function roundRect(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
}

export function ShareCard({ onClose }: { onClose: () => void }) {
  const s = useStore(); const t = themeOf(s.theme);
  const [kind, setKind] = useState<Kind>('travel');
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let alive = true, made: string | null = null;
    setUrl(null);
    drawCard(kind, s, t).then(b => { if (!alive) return; made = URL.createObjectURL(b); setBlob(b); setUrl(made); }).catch(e => setMsg(e instanceof Error ? e.message : 'Could not create the image'));
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [kind, s.visited, s.theme, s.profile.passportCover]);

  const share = async () => {
    if (!blob) return;
    const file = new File([blob], `wayfarer-${kind}.png`, { type: 'image/png' });
    try {
      if ((navigator as any).canShare?.({ files: [file] })) { await (navigator as any).share({ files: [file], title: 'My travels' }); feedback('success'); return; }
    } catch { /* cancelled or not allowed: fall back to saving */ }
    try { await downloadFile(file.name, blob); setMsg('Image saved'); feedback('success'); } catch (e) { setMsg(e instanceof Error ? e.message : 'Could not save the image'); }
    setTimeout(() => setMsg(''), 2500);
  };

  return (
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 70, background: 'rgba(0,0,0,.6)', display: 'flex', alignItems: 'flex-end' }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label="Share your travel card"
        style={{ width: '100%', background: t.surface, borderRadius: '24px 24px 0 0', padding: '10px 16px 22px', border: `1px solid ${t.line}`, display: 'flex', flexDirection: 'column', gap: 12, animation: 'wfSheetUp .28s cubic-bezier(.2,.9,.3,1) both' }}>
        <style>{`@keyframes wfSheetUp{from{transform:translateY(100%)}to{transform:none}}`}</style>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: t.line, margin: '0 auto' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 800, color: t.ink }}>Share your card</div>
          <button onClick={onClose} aria-label="Close" style={{ border: 0, background: 'none', color: t.muted, fontSize: 22, cursor: 'pointer' }}>×</button>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {([['travel', 'My travels'], ['passport', 'Passport'], ['year', 'This year']] as [Kind, string][]).map(([k, l]) => (
            <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} style={{ flex: 1, height: 36, borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer', border: `1.5px solid ${kind === k ? t.accent : t.line}`, background: kind === k ? t.accent : 'transparent', color: kind === k ? t.accentInk : t.ink }}>{l}</button>
          ))}
        </div>
        <div style={{ display: 'grid', placeItems: 'center', height: 380 }}>
          {url ? <img src={url} alt="Your travel card" style={{ height: '100%', borderRadius: 14, boxShadow: '0 12px 30px rgba(0,0,0,.45)' }} />
            : <div style={{ color: t.muted, fontSize: 14 }}>{msg || 'Making your card…'}</div>}
        </div>
        <div style={{ minHeight: 16, fontSize: 12, color: t.visited, textAlign: 'center' }}>{url ? msg : ''}</div>
        <button className="wf-glow" disabled={!blob} onClick={() => { void share(); }} style={{ height: 48, borderRadius: 14, border: 0, background: t.accent, color: t.accentInk, fontSize: 16, fontWeight: 800, cursor: 'pointer', opacity: blob ? 1 : 0.5 }}>Share or save image</button>
      </div>
    </div>
  );
}
