import { getState } from './store';

/** Short sounds made with the Web Audio API (no audio files) plus phone vibration. Both respect Settings. */
type Kind = 'tap' | 'success' | 'wrong' | 'win' | 'badge' | 'page' | 'cover';
let ctx: AudioContext | null = null;
const ac = () => {
  if (!ctx) { const C = (window as any).AudioContext || (window as any).webkitAudioContext; if (C) ctx = new C(); }
  if (ctx?.state === 'suspended') void ctx.resume();
  return ctx;
};
function tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', vol = 0.08) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + at);
  g.gain.setValueAtTime(0, c.currentTime + at);
  g.gain.linearRampToValueAtTime(vol, c.currentTime + at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + at); o.stop(c.currentTime + at + dur + 0.02);
}

/**
 * Paper sound: band-passed noise whose pitch sweeps and whose volume swells then fades,
 * like a page brushing through the air. A tiny random wobble keeps repeated turns from
 * sounding identical.
 */
let noiseBuf: AudioBuffer | null = null;
function rustle(at: number, dur: number, from: number, to: number, vol: number, q = 0.9) {
  const c = ac(); if (!c) return;
  if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) {
    noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 1.2), c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    // Pinkish noise sounds softer and more like paper than white noise
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048;
      d[i] = (b0 + b1 + b2 + w * 0.02) * 2.2;
    }
  }
  const t0 = c.currentTime + at, wob = 0.85 + Math.random() * 0.3;
  const src = c.createBufferSource(); src.buffer = noiseBuf;
  src.playbackRate.value = wob;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
  bp.frequency.setValueAtTime(from * wob, t0);
  bp.frequency.exponentialRampToValueAtTime(to * wob, t0 + dur);
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(bp).connect(hp).connect(g).connect(c.destination);
  src.start(t0, Math.random() * 0.4); src.stop(t0 + dur + 0.05);
}
/** Soft low thud, for a page or cover settling. */
function thud(at: number, vol: number, freq = 140) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(freq, t0); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t0 + 0.12);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
  o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + 0.16);
}
const SOUNDS: Record<Kind, () => void> = {
  tap: () => tone(880, 0, 0.05, 'triangle', 0.04),
  success: () => { tone(660, 0, 0.12); tone(990, 0.08, 0.18); },
  wrong: () => { tone(220, 0, 0.18, 'sawtooth', 0.05); tone(180, 0.1, 0.2, 'sawtooth', 0.04); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.28, 'triangle', 0.07)),
  badge: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.3, 'sine', 0.06)),
  // Page: quick lift flick, a sweeping swish as it turns over, a soft tap as it lands (timed to the 620ms flip)
  page: () => { rustle(0, 0.09, 4200, 2600, 0.05, 1.4); rustle(0.06, 0.42, 1800, 3600, 0.09); rustle(0.5, 0.1, 2400, 1500, 0.04, 1.2); thud(0.56, 0.035, 180); },
  // Cover: stiffer creak-swish and a heavier thump as it lies open (timed to the 700ms open)
  cover: () => { rustle(0, 0.5, 900, 2200, 0.08, 0.7); thud(0.62, 0.09, 110); rustle(0.62, 0.12, 1600, 900, 0.04); },
};
const BUZZ: Record<Kind, number | number[]> = { tap: 8, success: [15, 40, 25], wrong: [40, 30, 40], win: [30, 50, 30, 50, 80], badge: [20, 40, 20, 40, 60], page: [6, 540, 10], cover: [10, 600, 22] };

export function feedback(kind: Kind) {
  const st = getState().settings;
  try { if (st?.sound) SOUNDS[kind](); } catch { /* audio unavailable */ }
  try { if (st?.haptics && 'vibrate' in navigator) navigator.vibrate(BUZZ[kind]); } catch { /* not supported */ }
}
