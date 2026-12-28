import { getState } from './store';

/** Short sounds made with the Web Audio API (no audio files) plus phone vibration. Both respect Settings. */
type Kind = 'tap' | 'success' | 'wrong' | 'win' | 'badge';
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
const SOUNDS: Record<Kind, () => void> = {
  tap: () => tone(880, 0, 0.05, 'triangle', 0.04),
  success: () => { tone(660, 0, 0.12); tone(990, 0.08, 0.18); },
  wrong: () => { tone(220, 0, 0.18, 'sawtooth', 0.05); tone(180, 0.1, 0.2, 'sawtooth', 0.04); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.28, 'triangle', 0.07)),
  badge: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.3, 'sine', 0.06)),
};
const BUZZ: Record<Kind, number | number[]> = { tap: 8, success: [15, 40, 25], wrong: [40, 30, 40], win: [30, 50, 30, 50, 80], badge: [20, 40, 20, 40, 60] };

export function feedback(kind: Kind) {
  const st = getState().settings;
  try { if (st?.sound) SOUNDS[kind](); } catch { /* audio unavailable */ }
  try { if (st?.haptics && 'vibrate' in navigator) navigator.vibrate(BUZZ[kind]); } catch { /* not supported */ }
}
