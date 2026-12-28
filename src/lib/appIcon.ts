/**
 * Wayfarer app icon, drawn as SVG so it stays crisp at every size.
 * Store submissions need PNGs: iOS 1024×1024 (no transparency, square; iOS rounds the corners),
 * Android adaptive 512×512 foreground on a solid background. Use exportIconPng() to produce them.
 */
export const ICON_BG = '#0B1026';
export function appIconSvg(size = 1024, rounded = false) {
  const r = rounded ? size * 0.2237 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <defs>
    <radialGradient id="g" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#2A2470"/><stop offset="1" stop-color="${ICON_BG}"/></radialGradient>
    <linearGradient id="p" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#22E3B5"/><stop offset="1" stop-color="#7C5CFF"/></linearGradient>
  </defs>
  <rect width="100" height="100" rx="${(r / size) * 100}" fill="url(#g)"/>
  <circle cx="50" cy="52" r="30" fill="none" stroke="#F2F5FF" stroke-width="3.2" opacity="0.95"/>
  <ellipse cx="50" cy="52" rx="12" ry="30" fill="none" stroke="#F2F5FF" stroke-width="2.2" opacity="0.6"/>
  <path d="M20 52h60" stroke="#F2F5FF" stroke-width="2.2" opacity="0.6"/>
  <path d="M31 66 C 42 36, 60 72, 70 40" fill="none" stroke="url(#p)" stroke-width="5" stroke-linecap="round"/>
  <path d="M70 26c-5.5 0-9.5 4-9.5 9.3 0 6.8 9.5 14.7 9.5 14.7s9.5-7.9 9.5-14.7C79.5 30 75.5 26 70 26z" fill="#FF5FA2"/>
  <circle cx="70" cy="35.5" r="3.4" fill="${ICON_BG}"/>
</svg>`;
}
export const appIconDataUrl = (size = 256, rounded = true) => `data:image/svg+xml;utf8,${encodeURIComponent(appIconSvg(size, rounded))}`;

export async function exportIconPng(size: number): Promise<Blob> {
  const img = new Image();
  img.src = appIconDataUrl(size, false);
  await img.decode();
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = ICON_BG; ctx.fillRect(0, 0, size, size); // store icons must not be transparent
  ctx.drawImage(img, 0, 0, size, size);
  return await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Could not create image'))), 'image/png'));
}

/** Sets the browser tab icon and theme color (also used when the app is added to a home screen). */
export function installAppIcon() {
  const head = document.head;
  const set = (rel: string, href: string, extra: Record<string, string> = {}) => {
    let el = head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!el) { el = document.createElement('link'); el.rel = rel; head.appendChild(el); }
    el.href = href; Object.entries(extra).forEach(([k, v]) => el!.setAttribute(k, v));
  };
  set('icon', appIconDataUrl(64, true), { type: 'image/svg+xml' });
  set('apple-touch-icon', appIconDataUrl(180, false));
  let m = head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; head.appendChild(m); }
  m.content = ICON_BG;
  document.title = 'Wayfarer';
}
