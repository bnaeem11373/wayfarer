/** What the inside of the passport shares with its cover and with the trips: the tint of the paper, and the dates on the stamps. */
import type { Cover } from './covers';
import { mix } from './palettes';
import { isPlanned, type Trip } from './trips';

const channels = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
function hueOf(c: string): [hue: number, saturation: number] {
  const [r, g, b] = channels(c), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return [0, 0];
  const hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hue * 60, d / (1 - Math.abs(max + min - 1))];
}
function hsl(hue: number, s: number, l: number) {
  const part = (n: number) => { const k = (n + hue / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return '#' + [0, 8, 4].map((n) => Math.round(part(n) * 255).toString(16).padStart(2, '0')).join('');
}
const light = (c: string) => { const [r, g, b] = channels(c).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/** The cream paper of every passport, with a breath of the color of its cover. A cover without a color, such as a black one, lends the color of its foil. */
export function paperOf(cover: Cover) {
  const own = hueOf(cover.bg), [hue, s] = own[1] < 0.12 ? hueOf(cover.foil) : own;
  const rich = Math.min(0.6, Math.max(0.35, s)), tone = (l: number) => hsl(hue, rich, l), deep = hsl(hue, 0.5, 0.2);
  // Blue on cream only turns gray, so the bluer the cover, the cooler the paper below the tint.
  const cool = Math.max(0, Math.cos(((hue - 230) * Math.PI) / 180)), base = (cold: string, cream: string) => mix(cold, cream, cool);
  const paper = mix(tone(0.9), base('#EEF1F6', '#F4EEDC'), 0.5);
  let soft = mix(deep, '#8C7F5E', 0.35);
  while (contrast(soft, paper) < 4.8) soft = mix('#000000', soft, 0.06);
  return { paper, back: mix(tone(0.84), base('#E2E7F0', '#EDE5CC'), 0.5), edge: mix(tone(0.7), base('#C2CBDC', '#D9CFB2'), 0.4), lines: mix(tone(0.74), base('#D2D9E7', '#E3D9BD'), 0.34), soft, ink: mix(deep, '#2A2416', 0.55) };
}
/** As CSS variables, for every page inside `cover`. */
export function paperVars(cover: Cover) {
  const p = paperOf(cover);
  return { '--pp-paper': p.paper, '--pp-back': p.back, '--pp-edge': p.edge, '--pp-lines': p.lines, '--pp-soft': p.soft, '--pp-ink': p.ink };
}

/** The date on each stamp: the first trip you gave a date. Without one there is no date, because the app only knows when you tapped Traveled. */
export function stampDates(trips: Record<string, Trip[]> | undefined): Record<string, number> {
  const dates: Record<string, number> = {};
  for (const [code, list] of Object.entries(trips ?? {})) {
    const first = (Array.isArray(list) ? list : []).filter((t) => t?.month && !isPlanned(t)).map((t) => t.month).sort()[0];
    const [year, month] = (first ?? '').split('-').map(Number);
    if (year && month) dates[code] = new Date(year, month - 1, 15).getTime();
  }
  return dates;
}
