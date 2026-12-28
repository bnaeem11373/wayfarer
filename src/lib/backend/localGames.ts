/**
 * On-device "game server". Mirrors what the Supabase Edge Functions will do: the answer key
 * lives only here, players get prompts, every answer is checked, timed and scored here.
 */
import { COUNTRIES, countryName, continentOf } from '../store';
import { CITIES, centerOf, direction, features, keyOf, km, shuffle } from '../../components/games/geo';
import { CAPITALS, FLAGS } from '../../components/games/quiz';
import { LANDMARKS, landmarkById } from '../landmarks';
import { BackendError, type GameInfo, type GameKind, type GameOptions, type GamesApi, type GuessResult, type MysteryMode, type PinResult, type RoundPrompt, type RoundReveal } from './types';

const GRACE_MS = 1500;
const typedPts = (n: number) => [0, 1000, 800, 600, 450, 300, 200][n] ?? 100;
const pinPts = (d: number | null) => (d == null ? 0 : Math.round(1000 * Math.exp(-d / 1500)));

interface Turn { openedAt: number; deadline: number; closed: boolean; forfeited: boolean; guesses: string[]; solved: boolean; pin: { lat: number; lon: number } | null; km: number | null; points: number }
interface Game { info: GameInfo; lms: string[]; answers: string[]; choices: { code: string; name: string }[][]; cities: typeof CITIES; turns: Record<string, Turn>; scores: [number, number] }
const games = new Map<string, Game>();
const tk = (r: number, p: number) => `${r}:${p}`;
const known = () => new Set(COUNTRIES.map(c => c.code));

function pool(mode: MysteryMode): string[] {
  const k = known();
  if (mode === 'flag') return Object.keys(FLAGS).filter(c => k.has(c));
  if (mode === 'capital') return Object.keys(CAPITALS).filter(c => k.has(c));
  if (mode === 'landmark') return Array.from(new Set(LANDMARKS.map(l => l.country))).filter(c => k.has(c));
  return Array.from(new Set(features().map(keyOf).filter(c => k.has(c) && centerOf(c).area > 4)));
}
/** 6 options: the answer plus 5 decoys, preferring countries on the same continent so it isn't too easy. */
function makeChoices(answer: string, all: string[], seed: number) {
  const cont = continentOf(answer);
  const same = shuffle(all.filter(c => c !== answer && continentOf(c) === cont), seed);
  const other = shuffle(all.filter(c => c !== answer && continentOf(c) !== cont), seed + 1);
  const decoys = [...same.slice(0, 3), ...other].slice(0, 5);
  return shuffle([answer, ...decoys], seed + 2).map(c => ({ code: c, name: countryName(c) }));
}

function getGame(id: string) { const g = games.get(id); if (!g) throw new BackendError('Game not found.'); return g; }
function close(g: Game, t: Turn, player: 0 | 1) { if (t.closed) return; t.closed = true; g.scores[player] += t.points; }
function liveTurn(g: Game, round: number, player: 0 | 1) {
  const t = g.turns[tk(round, player)];
  if (!t) throw new BackendError('This turn has not started.');
  if (t.closed) throw new BackendError('This turn is already over.');
  if (Date.now() > t.deadline + GRACE_MS) { forfeit(g, t, player); throw new BackendError('Time is up.'); }
  return t;
}
/** No answer, 0 points: any guesses already made don't count. */
function forfeit(g: Game, t: Turn, player: 0 | 1) {
  if (t.closed) return;
  t.forfeited = true; t.solved = false; t.points = 0; t.pin = null; t.km = null;
  close(g, t, player);
}

export const localGames: GamesApi = {
  async create(kind: GameKind, players, opts: GameOptions) {
    const rounds = opts.rounds === 10 ? 10 : 5;
    const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const mode: MysteryMode = opts.mode ?? 'outline';
    const style = opts.style ?? 'choice';
    const seed = Date.now();
    const choiceSec = { outline: 15, flag: 12, capital: 12, landmark: 12 }[mode];
    const typedSec = { outline: 45, flag: 35, capital: 35, landmark: 35 }[mode];
    const info: GameInfo = {
      id, kind, rounds, players,
      turnSeconds: kind === 'pin' ? 20 : style === 'choice' ? choiceSec : typedSec,
      mode: kind === 'mystery' ? mode : undefined, style: kind === 'mystery' ? style : undefined,
      maxGuesses: kind === 'mystery' ? (style === 'choice' ? 1 : 6) : 1,
    };
    const choicePool = Array.from(known());
    let lms: string[] = [], answers: string[] = [], all: string[] = [];
    if (kind === 'mystery' && mode === 'landmark') {
      // One landmark per country per game, so answers never repeat
      const used = new Set<string>();
      lms = shuffle(LANDMARKS, seed).filter(l => known().has(l.country) && !used.has(l.country) && (used.add(l.country), true)).slice(0, rounds).map(l => l.id);
      answers = lms.map(id => landmarkById(id)!.country);
    } else {
      all = kind === 'mystery' ? pool(mode) : [];
      answers = shuffle(all, seed).slice(0, rounds);
    }
    games.set(id, {
      info, answers, lms,
      choices: style === 'choice' ? answers.map((a, i) => makeChoices(a, mode === 'outline' || mode === 'landmark' ? choicePool : all, seed + i * 11)) : [],
      cities: shuffle(CITIES, seed + 7).slice(0, rounds), turns: {}, scores: [0, 0],
    });
    return info;
  },

  async openTurn(id, round, player) {
    const g = getGame(id);
    if (round < 0 || round >= g.info.rounds) throw new BackendError('Invalid round.');
    if (player === 1 && !g.turns[tk(round, 0)]?.closed) throw new BackendError('Wait for the first player to finish.');
    if (round > 0 && !g.turns[tk(round - 1, 1)]?.closed) throw new BackendError('Finish the previous round first.');
    let t = g.turns[tk(round, player)];
    if (t?.closed) throw new BackendError('This turn is already over.');
    if (!t) { // opened once: reopening never resets the clock
      const now = Date.now();
      t = { openedAt: now, deadline: now + g.info.turnSeconds * 1000, closed: false, forfeited: false, guesses: [], solved: false, pin: null, km: null, points: 0 };
      g.turns[tk(round, player)] = t;
    }
    const p: RoundPrompt = { round, openedAt: t.openedAt, deadline: t.deadline };
    if (g.info.kind === 'pin') { p.cityName = g.cities[round].name; return p; }
    const a = g.answers[round];
    if (g.info.mode === 'flag') p.flagCode = a;
    else if (g.info.mode === 'capital') p.capital = CAPITALS[a];
    else if (g.info.mode === 'landmark') { const lm = landmarkById(g.lms[round])!; p.landmark = { name: lm.name, kind: lm.kind, region: lm.region }; }
    else p.outlineKey = a; // the server version sends only the drawn shape
    if (g.info.style === 'choice') p.choices = g.choices[round];
    return p;
  },

  async guess(id, round, player, code): Promise<GuessResult> {
    const g = getGame(id); const t = liveTurn(g, round, player);
    if (g.info.kind !== 'mystery') throw new BackendError('Wrong game type.');
    if (g.info.style === 'choice' && !g.choices[round].some(c => c.code === code)) throw new BackendError('Pick one of the six options.');
    if (!COUNTRIES.some(c => c.code === code)) throw new BackendError('Not a valid country.');
    if (t.guesses.includes(code)) throw new BackendError('Already guessed.');
    const answer = g.answers[round];
    t.guesses.push(code);
    const correct = code === answer;
    if (correct) {
      t.solved = true;
      if (g.info.style === 'choice') {
        // Speed bonus: 500 for a right answer, up to +500 more the faster you answer
        const frac = Math.max(0, (t.deadline - Date.now()) / (g.info.turnSeconds * 1000));
        t.points = 500 + Math.round(500 * frac);
      } else t.points = typedPts(t.guesses.length);
    }
    const a = centerOf(answer), c = centerOf(code), d = direction(c, a);
    const wrong = t.guesses.length - (t.solved ? 1 : 0);
    const hints = g.info.style === 'type'
      ? [wrong >= 2 && `Continent: ${continentOf(answer) ?? 'World'}`, wrong >= 4 && `Starts with "${countryName(answer)[0]}"`].filter(Boolean) as string[]
      : [];
    const done = correct || t.guesses.length >= g.info.maxGuesses;
    if (done) close(g, t, player);
    return { correct, km: correct ? 0 : km(c, a), deg: d.deg, dirLabel: d.label, points: t.points, done, hints };
  },

  async pin(id, round, player, pos): Promise<PinResult> {
    const g = getGame(id); const t = liveTurn(g, round, player);
    if (g.info.kind !== 'pin') throw new BackendError('Wrong game type.');
    const city = g.cities[round];
    t.pin = pos; t.km = pos ? km({ lat: pos.lat, lon: pos.lon }, city) : null; t.points = pinPts(t.km);
    close(g, t, player);
    return { km: t.km, points: t.points };
  },

  async forfeitTurn(id, round, player) {
    const g = getGame(id); const t = g.turns[tk(round, player)];
    if (t) forfeit(g, t, player);
  },

  async reveal(id, round): Promise<RoundReveal> {
    const g = getGame(id);
    const a = g.turns[tk(round, 0)], b = g.turns[tk(round, 1)];
    if (!a?.closed || !b?.closed) throw new BackendError('Both players must finish this round first.');
    if (g.info.kind === 'mystery') {
      const ans = g.answers[round];
      return {
        answerName: countryName(ans),
        answerCountry: g.info.mode === 'capital' ? `Capital: ${CAPITALS[ans]}`
          : g.info.mode === 'landmark' ? (() => { const lm = landmarkById(g.lms[round])!; return `${lm.name} is in ${lm.place}`; })() : undefined,
        players: [a, b].map(t => ({ solved: t.solved, guesses: t.forfeited ? 0 : t.guesses.length, points: t.points, forfeited: t.forfeited, pick: t.guesses[t.guesses.length - 1] })),
      };
    }
    const c = g.cities[round];
    return { answerName: c.name, answerCountry: c.country, lat: c.lat, lon: c.lon, players: [a, b].map(t => ({ km: t.km, pin: t.pin, points: t.points, forfeited: t.forfeited })) };
  },

  async scores(id) { return [...getGame(id).scores] as [number, number]; },
};

/** Answer key for a finished game only (end screen). */
export function finishedAnswers(id: string): string[] {
  const g = getGame(id);
  if (!g.turns[tk(g.info.rounds - 1, 1)]?.closed) throw new BackendError('Game is not finished.');
  return g.info.kind === 'mystery' ? g.answers.map(countryName) : g.cities.map(c => c.name);
}
