/** Films the replay as an upright video, the shape phones and stories use, with its own titles. */
import type { AppTheme } from './palettes';

/** `title` stays at the top right. `row` gives it a line of its own, when it is too long to share one. */
export interface Titles { title: string; row: boolean; place: string; date: string; left: [string, string]; right: [string, string]; progress: number; name: string; finale: boolean }
const W = 720, H = 1280;
const FONT = 'ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif';
const TYPES = ['video/mp4;codecs=avc1.4D401F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

export const videoType = () => (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream
  ? '' : TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? '');

/** Whether the title would touch any of the small lines on the left. Asked once for the whole film, so nothing jumps. */
export function needsRow(title: string, lines: string[]): boolean {
  const g = document.createElement('canvas').getContext('2d')!;
  g.font = `800 32px ${FONT}`;
  const wide = g.measureText(title).width;
  g.font = `700 30px ${FONT}`;
  return !!title && wide + Math.max(0, ...lines.map((s) => g.measureText(s).width)) + 32 > W - 96;
}

export class Recorder {
  private canvas = document.createElement('canvas');
  private pen: CanvasRenderingContext2D;
  private tape: MediaRecorder;
  private parts: Blob[] = [];
  private last = 0;
  private hide = () => { if (this.tape.state !== 'inactive') document.hidden ? this.tape.pause() : this.tape.resume(); };

  constructor(private theme: AppTheme, type: string) {
    this.canvas.width = W;
    this.canvas.height = H;
    this.pen = this.canvas.getContext('2d', { alpha: false })!;
    this.tape = new MediaRecorder(this.canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 6e6 });
    this.tape.ondataavailable = (e) => { if (e.data.size) this.parts.push(e.data); };
    document.addEventListener('visibilitychange', this.hide);
  }

  frame(globe: HTMLCanvasElement, route: HTMLCanvasElement, t: Titles, ring: number) {
    const now = performance.now();
    if (now - this.last < 28) return;
    this.last = now;
    const g = this.pen, { theme } = this;
    g.globalAlpha = 1;
    g.fillStyle = theme.bg;
    g.fillRect(0, 0, W, H);
    // The map fills the width; a little above the middle leaves room for the numbers.
    const k = Math.max(W / globe.width, 860 / globe.height), w = globe.width * k, h = globe.height * k, x = (W - w) / 2, y = 640 - h / 2;
    const r = ring * (globe.width / globe.clientWidth) * k;
    if (r < 900) {
      const glow = g.createRadialGradient(W / 2, 640, r * 0.96, W / 2, 640, r * 1.16);
      glow.addColorStop(0, `${theme.accent}${theme.dark ? '8c' : '66'}`);
      glow.addColorStop(1, `${theme.accent}00`);
      g.fillStyle = glow;
      g.beginPath(); g.arc(W / 2, 640, r * 1.16, 0, 7); g.fill();
    }
    g.drawImage(globe, x, y, w, h);
    g.drawImage(route, x, y, w, h);
    const fade = (from: number, to: number) => {
      const f = g.createLinearGradient(0, from, 0, to);
      f.addColorStop(0, theme.bg); f.addColorStop(0.55, `${theme.bg}e0`); f.addColorStop(1, `${theme.bg}00`);
      g.fillStyle = f; g.fillRect(0, Math.min(from, to), W, Math.abs(to - from));
    };
    const down = t.title && t.row ? 34 : 0;
    fade(0, 300 + down);
    fade(H, H - 330);

    const write = (s: string, px: number, py: number, size: number, weight: number, color: string, align: CanvasTextAlign = 'left', room = W - 96) => {
      g.textAlign = align; g.fillStyle = color;
      do g.font = `${weight} ${size}px ${FONT}`; while (g.measureText(s).width > room && (size -= 2) > 20);
      g.fillText(s, px, py);
    };
    if (t.title) write(t.title, W - 48, down ? 74 : 92, 32, 800, theme.ink, 'right');
    write(t.date, 48, 92 + down, 30, 700, theme.visited);
    write(t.place, 48, 156 + down, 60, 800, theme.ink);
    write(t.left[0], 48, 1128, 76, 800, theme.ink);
    write(t.left[1], 48, 1166, 28, 600, theme.muted);
    write(t.right[0], W - 48, 1128, 76, 800, theme.ink, 'right', 380);
    write(t.right[1], W - 48, 1166, 28, 600, theme.muted, 'right');
    g.fillStyle = theme.line; g.fillRect(48, 1196, W - 96, 5);
    g.fillStyle = theme.visited; g.fillRect(48, 1196, (W - 96) * t.progress, 5);
    write('Safarpolis', 48, 1242, 28, 800, theme.visited);
    write(t.name, W - 48, 1242, 26, 600, theme.muted, 'right', 400);
    if (this.tape.state === 'inactive' && !this.parts.length) this.tape.start(1000);
  }

  finish(title: string): Promise<File | null> {
    const name = title.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'replay';
    document.removeEventListener('visibilitychange', this.hide);
    return new Promise((done) => {
      const wrap = () => {
        const type = this.tape.mimeType.split(';')[0] || 'video/webm';
        done(this.parts.length ? new File(this.parts, `safarpolis-${name}.${type.includes('mp4') ? 'mp4' : 'webm'}`, { type }) : null);
      };
      if (this.tape.state === 'inactive') return wrap();
      this.tape.onstop = wrap;
      this.tape.onerror = () => done(null);
      this.tape.stop();
    });
  }

  cancel() {
    document.removeEventListener('visibilitychange', this.hide);
    if (this.tape.state !== 'inactive') this.tape.stop();
  }
}
