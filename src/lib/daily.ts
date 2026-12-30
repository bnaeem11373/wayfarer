/**
 * One geography question per local day. The question is locked to the date, so
 * leaving and coming back shows the same one. The answer stays in this module
 * until the turn is over.
 */
import { COUNTRIES, continentOf, countryName } from './store';
import { centerOf, features, keyOf, shuffle } from '../components/games/geo';
import { CAPITALS, FLAGS } from '../components/games/quiz';
import { LANDMARKS } from './landmarks';
import type { MysteryMode } from './backend';

const KEY = 'wayfarer.daily';
const MODES: MysteryMode[] = ['outline', 'flag', 'capital', 'landmark'];
const SECONDS: Record<MysteryMode, number> = { outline: 15, flag: 12, capital: 12, landmark: 12 };
const GRACE_MS = 1500;

export const DAILY_LABEL: Record<MysteryMode, string> = { outline: 'Outline', flag: 'Flag', capital: 'Capital', landmark: 'Landmark' };

export interface DailyChoice { code: string; name: string }
export interface DailyPrompt {
  mode: MysteryMode;
  seconds: number;
  deadline: number;
  choices: DailyChoice[];
  outlineKey?: string;
  flagCode?: string;
  capital?: string;
  landmark?: { name: string; kind: 'built' | 'nature' | 'ancient'; region: string };
}
export interface DailyResult {
  mode: MysteryMode;
  correct: boolean;
  points: number;
  forfeited: boolean;
  answerName: string;
  detail?: string;
  streak: number;
  best: number;
}
export interface DailyStatus {
  mode: MysteryMode;
  seconds: number;
  done: boolean;
  expired: boolean;
  correct: boolean;
  points: number;
  forfeited: boolean;
  answerName?: string;
  streak: number;
  best: number;
}

interface Save {
  streak: number;
  best: number;
  streakDay: string;
  day?: string;
  openedAt?: number;
  deadline?: number;
  done?: boolean;
  correct?: boolean;
  points?: number;
  forfeited?: boolean;
  answerName?: string;
  detail?: string;
  pick?: string;
}

const empty = (): Save => ({ streak: 0, best: 0, streakDay: '' });

export function todayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function shiftKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return todayKey(dt);
}

function dayIndex(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function load(): Save {
  try {
    const r = localStorage.getItem(KEY);
    if (r) return { ...empty(), ...JSON.parse(r) };
  } catch { /* ignore */ }
  return empty();
}

function persist(s: Save) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

function known() { return new Set(COUNTRIES.map(c => c.code)); }

function pool(mode: MysteryMode): string[] {
  const k = known();
  if (mode === 'flag') return Object.keys(FLAGS).filter(c => k.has(c));
  if (mode === 'capital') return Object.keys(CAPITALS).filter(c => k.has(c));
  if (mode === 'landmark') return Array.from(new Set(LANDMARKS.map(l => l.country))).filter(c => k.has(c));
  return Array.from(new Set(features().map(keyOf).filter(c => k.has(c) && centerOf(c).area > 4)));
}

function makeChoices(answer: string, all: string[], seed: number): DailyChoice[] {
  const cont = continentOf(answer);
  const same = shuffle(all.filter(c => c !== answer && continentOf(c) === cont), seed);
  const other = shuffle(all.filter(c => c !== answer && continentOf(c) !== cont), seed + 1);
  const decoys = [...same.slice(0, 3), ...other].slice(0, 5);
  return shuffle([answer, ...decoys], seed + 2).map(c => ({ code: c, name: countryName(c) }));
}

interface Puzzle {
  mode: MysteryMode;
  answer: string;
  choices: DailyChoice[];
  seconds: number;
  outlineKey?: string;
  flagCode?: string;
  capital?: string;
  landmark?: DailyPrompt['landmark'];
  detail?: string;
}

function puzzle(day: string): Puzzle {
  const mode = MODES[((dayIndex(day) % MODES.length) + MODES.length) % MODES.length];
  const seed = hash(`${day}:${mode}`);
  const k = known();
  const seconds = SECONDS[mode];
  if (mode === 'landmark') {
    const list = LANDMARKS.filter(l => k.has(l.country));
    const lm = shuffle(list, seed)[0];
    const all = Array.from(k);
    return { mode, answer: lm.country, choices: makeChoices(lm.country, all, seed), seconds, landmark: { name: lm.name, kind: lm.kind, region: lm.region }, detail: `${lm.name} is in ${lm.place}` };
  }
  const all = pool(mode);
  const answer = shuffle(all, seed)[0];
  const choicePool = mode === 'outline' ? Array.from(k) : all;
  const base: Puzzle = { mode, answer, choices: makeChoices(answer, choicePool, seed), seconds };
  if (mode === 'flag') base.flagCode = answer;
  else if (mode === 'capital') { base.capital = CAPITALS[answer]; base.detail = `Capital: ${CAPITALS[answer]}`; }
  else base.outlineKey = answer;
  return base;
}

function toPrompt(p: Puzzle, deadline: number): DailyPrompt {
  return { mode: p.mode, seconds: p.seconds, deadline, choices: p.choices, outlineKey: p.outlineKey, flagCode: p.flagCode, capital: p.capital, landmark: p.landmark };
}

function visibleStreak(s: Save, today = todayKey()): number {
  if (s.streakDay === today || s.streakDay === shiftKey(today, -1)) return s.streak;
  return 0;
}

function close(save: Save, day: string, patch: Pick<Save, 'correct' | 'points' | 'forfeited' | 'answerName' | 'detail' | 'pick'>): Save {
  const next = save.streakDay === day ? save.streak : save.streakDay === shiftKey(day, -1) ? save.streak + 1 : 1;
  const out: Save = {
    ...save,
    ...patch,
    day,
    done: true,
    streak: next,
    best: Math.max(save.best, next),
    streakDay: day,
  };
  persist(out);
  return out;
}

/** Closes a turn whose clock already ran out, so a reload cannot restart it. */
export function settleDaily(): boolean {
  const save = load();
  if (!save.day || save.done || !save.deadline) return false;
  if (Date.now() <= save.deadline + GRACE_MS) return false;
  const p = puzzle(save.day);
  close(save, save.day, { correct: false, points: 0, forfeited: true, answerName: countryName(p.answer), detail: p.detail, pick: undefined });
  return true;
}

export function dailyStatus(): DailyStatus {
  const today = todayKey();
  const save = load();
  const mode = MODES[((dayIndex(today) % MODES.length) + MODES.length) % MODES.length];
  const mine = save.day === today;
  const expired = !!(mine && save.openedAt && !save.done && save.deadline && Date.now() > save.deadline + GRACE_MS);
  return {
    mode, seconds: SECONDS[mode],
    done: !!(mine && save.done),
    expired,
    correct: !!(mine && save.correct),
    points: mine ? save.points ?? 0 : 0,
    forfeited: !!(mine && save.forfeited),
    answerName: mine && save.done ? save.answerName : undefined,
    streak: visibleStreak(save, today),
    best: save.best,
  };
}

/** Starts today's clock, or returns nothing if today is already finished. */
export function openDaily(): DailyPrompt | DailyResult {
  settleDaily();
  const today = todayKey();
  const save = load();
  if (save.day === today && save.done) return resultOf(save);
  const p = puzzle(today);
  if (save.day === today && save.deadline && Date.now() <= save.deadline + GRACE_MS) return toPrompt(p, save.deadline);
  const now = Date.now();
  const deadline = now + p.seconds * 1000;
  persist({ ...save, day: today, openedAt: now, deadline, done: false, correct: false, points: 0, forfeited: false, answerName: undefined, detail: undefined, pick: undefined });
  return toPrompt(p, deadline);
}

export function isDailyResult(x: DailyPrompt | DailyResult): x is DailyResult {
  return 'answerName' in x && !('choices' in x);
}

export function answerDaily(code: string): DailyResult {
  const save = load();
  if (!save.day || !save.deadline || save.done) {
    if (save.done && save.day) return resultOf(save);
    throw new Error('Today\'s challenge has not started.');
  }
  const p = puzzle(save.day);
  if (Date.now() > save.deadline + GRACE_MS) {
    return resultOf(close(save, save.day, { correct: false, points: 0, forfeited: true, answerName: countryName(p.answer), detail: p.detail }));
  }
  if (!p.choices.some(c => c.code === code)) throw new Error('Pick one of the six options.');
  const correct = code === p.answer;
  const frac = Math.max(0, (save.deadline - Date.now()) / (p.seconds * 1000));
  const points = correct ? 500 + Math.round(500 * frac) : 0;
  return resultOf(close(save, save.day, { correct, points, forfeited: false, answerName: countryName(p.answer), detail: p.detail, pick: code }));
}

export function forfeitDaily(): DailyResult | null {
  const save = load();
  if (!save.day || !save.deadline || save.done) return save.done && save.day ? resultOf(save) : null;
  const p = puzzle(save.day);
  return resultOf(close(save, save.day, { correct: false, points: 0, forfeited: true, answerName: countryName(p.answer), detail: p.detail }));
}

function resultOf(save: Save): DailyResult {
  return {
    mode: puzzle(save.day || todayKey()).mode,
    correct: !!save.correct,
    points: save.points ?? 0,
    forfeited: !!save.forfeited,
    answerName: save.answerName ?? '',
    detail: save.detail,
    streak: save.streak,
    best: save.best,
  };
}
