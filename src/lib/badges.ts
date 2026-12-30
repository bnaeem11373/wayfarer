import { continentOf, type State } from './store';
import { LANDMARKS, landmarkById } from './landmarks';

export interface GameResult { g: 'mystery' | 'pin'; mode?: 'outline' | 'flag' | 'capital' | 'landmark'; vs: string; me: number; them: number; rounds: number; at: number }
export const GAMES_KEY = 'wayfarer.games';
export const loadGames = (): GameResult[] => { try { return JSON.parse(localStorage.getItem(GAMES_KEY) ?? '[]'); } catch { return []; } };
const dailyBest = (): number => { try { return JSON.parse(localStorage.getItem('wayfarer.daily') ?? '{}').best ?? 0; } catch { return 0; } };

export type BadgeGroup = 'Travel' | 'Regions' | 'Landmarks' | 'Games' | 'Social';
export interface Badge { id: string; name: string; desc: string; group: BadgeGroup; cur: number; goal: number }

const SOUTH_AMERICA = ['ar', 'bo', 'br', 'cl', 'co', 'ec', 'gy', 'py', 'pe', 'sr', 'uy', 've'];
const NORDIC = ['dk', 'fi', 'is', 'no', 'se'];
const GULF = ['ae', 'bh', 'kw', 'om', 'qa', 'sa'];
const has = (s: State, list: string[]) => list.filter(c => s.visited.includes(c)).length;

/** Every badge, computed from current data. Order = display order. */
export function badges(s: State, games: GameResult[] = loadGames()): Badge[] {
  const v = s.visited.length;
  const conts = new Set(s.visited.map(continentOf).filter(c => c && c !== 'World')).size;
  const wins = games.filter(g => g.me > g.them).length;
  let streak = 0, best = 0;
  for (const g of [...games].reverse()) { if (g.me > g.them) { streak++; best = Math.max(best, streak); } else streak = 0; }
  const flagWins = games.filter(g => g.g === 'mystery' && g.mode === 'flag' && g.me > g.them).length;
  const capWins = games.filter(g => g.g === 'mystery' && g.mode === 'capital' && g.me > g.them).length;
  const pinWins = games.filter(g => g.g === 'pin' && g.me > g.them).length;
  const lmWins = games.filter(g => g.g === 'mystery' && g.mode === 'landmark' && g.me > g.them).length;
  const rivals = new Set(games.map(g => g.vs)).size;
  const passed = s.friends.filter(f => v > f.visited).length;
  const seen = (s.landmarks ?? []).map(landmarkById).filter(Boolean) as NonNullable<ReturnType<typeof landmarkById>>[];
  const n = seen.length;
  const wonders = seen.filter(l => l.wonder).length;
  const nature = seen.filter(l => l.kind === 'nature').length;
  const ancient = seen.filter(l => l.kind === 'ancient').length;
  const inRegion = (r: string) => seen.filter(l => l.region === r).length;
  const regionsSeen = new Set(seen.map(l => l.region)).size;
  const italy = ['colosseum', 'pisa', 'trevi'].filter(id => s.landmarks?.includes(id)).length;
  const waterfalls = ['victoria', 'niagara', 'iguazu'].filter(id => s.landmarks?.includes(id)).length;
  return [
    { id: 'first', name: 'First stamp', desc: 'Log 1 country', group: 'Travel', cur: v, goal: 1 },
    { id: 'explorer', name: 'Explorer', desc: 'Visit 10 countries', group: 'Travel', cur: v, goal: 10 },
    { id: 'globetrotter', name: 'Globetrotter', desc: 'Visit 25 countries', group: 'Travel', cur: v, goal: 25 },
    { id: 'half', name: 'Half century', desc: 'Visit 50 countries', group: 'Travel', cur: v, goal: 50 },
    { id: 'dreamer', name: 'Dreamer', desc: 'Add 5 wish-list places', group: 'Travel', cur: s.wish.length, goal: 5 },
    { id: 'continental', name: 'Continental', desc: 'Visit 4 continents', group: 'Regions', cur: conts, goal: 4 },
    { id: 'six', name: 'All six', desc: 'Visit 6 continents', group: 'Regions', cur: conts, goal: 6 },
    { id: 'south-am', name: 'South America sweep', desc: 'Visit all 12 countries', group: 'Regions', cur: has(s, SOUTH_AMERICA), goal: SOUTH_AMERICA.length },
    { id: 'nordic', name: 'Nordic circle', desc: 'Visit all 5 Nordic countries', group: 'Regions', cur: has(s, NORDIC), goal: NORDIC.length },
    { id: 'gulf', name: 'Gulf hopper', desc: 'Visit 3 Gulf countries', group: 'Regions', cur: has(s, GULF), goal: 3 },
    { id: 'lm-first', name: 'Sightseer', desc: 'See your first landmark', group: 'Landmarks', cur: n, goal: 1 },
    { id: 'lm-10', name: 'Postcard collector', desc: 'See 10 landmarks', group: 'Landmarks', cur: n, goal: 10 },
    { id: 'lm-25', name: 'Bucket-list legend', desc: 'See 25 landmarks', group: 'Landmarks', cur: n, goal: 25 },
    { id: 'lm-all', name: 'Seen it all', desc: `See all ${LANDMARKS.length} landmarks`, group: 'Landmarks', cur: n, goal: LANDMARKS.length },
    { id: 'lm-wonders', name: 'Seven wonders', desc: 'See all New 7 Wonders', group: 'Landmarks', cur: wonders, goal: 7 },
    { id: 'lm-nature', name: 'Wild at heart', desc: 'See 5 natural wonders', group: 'Landmarks', cur: nature, goal: 5 },
    { id: 'lm-ancient', name: 'Time traveler', desc: 'See 5 ancient sites', group: 'Landmarks', cur: ancient, goal: 5 },
    { id: 'lm-italy', name: 'La dolce vita', desc: 'Colosseum, Pisa and Trevi Fountain', group: 'Landmarks', cur: italy, goal: 3 },
    { id: 'lm-falls', name: 'Falls chaser', desc: 'Victoria, Niagara and Iguazú Falls', group: 'Landmarks', cur: waterfalls, goal: 3 },
    { id: 'lm-europe', name: 'Grand tour', desc: 'See 8 landmarks in Europe', group: 'Landmarks', cur: inRegion('Europe'), goal: 8 },
    { id: 'lm-asia', name: 'Silk Road', desc: 'See 6 landmarks in Asia', group: 'Landmarks', cur: inRegion('Asia'), goal: 6 },
    { id: 'lm-americas', name: 'Pan-American', desc: 'See 6 landmarks in the Americas', group: 'Landmarks', cur: inRegion('Americas'), goal: 6 },
    { id: 'lm-regions', name: 'Five corners', desc: 'See a landmark in all 5 regions', group: 'Landmarks', cur: regionsSeen, goal: 5 },
    { id: 'first-win', name: 'First victory', desc: 'Win a game', group: 'Games', cur: wins, goal: 1 },
    { id: 'champ', name: 'Champion', desc: 'Win 10 games', group: 'Games', cur: wins, goal: 10 },
    { id: 'streak', name: 'On fire', desc: 'Win 3 games in a row', group: 'Games', cur: best, goal: 3 },
    { id: 'flag-master', name: 'Flag master', desc: 'Win 3 Flag games', group: 'Games', cur: flagWins, goal: 3 },
    { id: 'capital-pro', name: 'Capital pro', desc: 'Win 3 Capital games', group: 'Games', cur: capWins, goal: 3 },
    { id: 'sharpshooter', name: 'Sharpshooter', desc: 'Win 3 Pin Drop duels', group: 'Games', cur: pinWins, goal: 3 },
    { id: 'tour-guide', name: 'Tour guide', desc: 'Win 3 Landmark games', group: 'Games', cur: lmWins, goal: 3 },
    { id: 'daily-week', name: 'Regular', desc: 'Keep a 7-day daily streak', group: 'Games', cur: dailyBest(), goal: 7 },
    { id: 'social', name: 'Social', desc: 'Add 3 friends', group: 'Social', cur: s.friends.length, goal: 3 },
    { id: 'rivals', name: 'Rivalries', desc: 'Play 3 different opponents', group: 'Social', cur: rivals, goal: 3 },
    { id: 'climber', name: 'Climber', desc: 'Pass 2 friends on the leaderboard', group: 'Social', cur: passed, goal: 2 },
  ];
}
export const unlocked = (b: Badge) => b.cur >= b.goal;
