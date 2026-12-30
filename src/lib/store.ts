import { useEffect, useState } from 'react';
import worldMap from '@highcharts/map-collection/custom/world.topo.json';
import worldHi from '@highcharts/map-collection/custom/world-highres.topo.json';

export type ThemeId = 'rainforest' | 'deepsea' | 'aurora' | 'glacier' | 'lagoon' | 'meadow';
export interface Theme {
  id: ThemeId; name: string; dark: boolean;
  bg: string; surface: string; ink: string; muted: string; line: string;
  accent: string; accentInk: string; visited: string; wish: string; land: string; ocean: string;
  /** Error / destructive color that is readable on this theme. */
  danger: string;
}
/** 3 dark and 3 light nature themes. All text/background pairs meet WCAG AA contrast. */
export const THEMES: Theme[] = [
  { id: 'rainforest', name: 'Rainforest', dark: true, bg: '#0B1A14', surface: '#13271E', ink: '#EAF5EE', muted: '#9DBFAE', line: '#21402F', accent: '#3DDC97', accentInk: '#06150E', visited: '#3DDC97', wish: '#F2B84B', land: '#24402F', ocean: '#0E2019', danger: '#FF7A7A' },
  { id: 'deepsea', name: 'Deep Sea', dark: true, bg: '#06141F', surface: '#0D2230', ink: '#E6F4FA', muted: '#94B8C8', line: '#1A3A4C', accent: '#22C7E0', accentInk: '#04141C', visited: '#22C7E0', wish: '#FF7F6B', land: '#1C3A4E', ocean: '#081A28', danger: '#FF7A7A' },
  { id: 'aurora', name: 'Northern Lights', dark: true, bg: '#0A0F1E', surface: '#141A30', ink: '#EEF2FF', muted: '#A3ADCF', line: '#252E52', accent: '#6B5CF0', accentInk: '#FFFFFF', visited: '#4CF0B0', wish: '#F26DD0', land: '#252F55', ocean: '#0D1428', danger: '#FF7A7A' },
  { id: 'glacier', name: 'Glacier', dark: false, bg: '#EEF6FB', surface: '#FFFFFF', ink: '#0D2A3D', muted: '#4A6478', line: '#CFE2EE', accent: '#156A9C', accentInk: '#FFFFFF', visited: '#156A9C', wish: '#C0392B', land: '#D6E6F0', ocean: '#E2F1FA', danger: '#B42318' },
  { id: 'lagoon', name: 'Lagoon', dark: false, bg: '#ECF8F5', surface: '#FFFFFF', ink: '#08302C', muted: '#3E6762', line: '#C6E8E1', accent: '#0B7568', accentInk: '#FFFFFF', visited: '#0B7568', wish: '#C0502A', land: '#CFEAE4', ocean: '#DDF4F7', danger: '#B42318' },
  { id: 'meadow', name: 'Meadow', dark: false, bg: '#F3F6EC', surface: '#FFFFFF', ink: '#1E2B14', muted: '#56634A', line: '#DCE5CC', accent: '#3F6620', accentInk: '#FFFFFF', visited: '#3F6620', wish: '#8546AE', land: '#E0E8D2', ocean: '#E9F1F2', danger: '#B42318' },
];
/** Old saved theme ids map to the closest new one. */
const OLD_THEMES: Record<string, ThemeId> = { atlas: 'aurora', midnight: 'deepsea', canyon: 'rainforest' };

export interface Country { code: string; name: string; continent: string }
const BASE: Country[] = [
  ['us','United States','North America'],['ca','Canada','North America'],['mx','Mexico','North America'],['cr','Costa Rica','North America'],['ni','Nicaragua','North America'],['cu','Cuba','North America'],
  ['br','Brazil','South America'],['ar','Argentina','South America'],['pe','Peru','South America'],['cl','Chile','South America'],['co','Colombia','South America'],
  ['gb','United Kingdom','Europe'],['fr','France','Europe'],['es','Spain','Europe'],['pt','Portugal','Europe'],['it','Italy','Europe'],['de','Germany','Europe'],['nl','Netherlands','Europe'],['ch','Switzerland','Europe'],['gr','Greece','Europe'],['is','Iceland','Europe'],['no','Norway','Europe'],['ie','Ireland','Europe'],['hr','Croatia','Europe'],['tr','Turkey','Europe'],
  ['jp','Japan','Asia'],['cn','China','Asia'],['kr','South Korea','Asia'],['th','Thailand','Asia'],['vn','Vietnam','Asia'],['id','Indonesia','Asia'],['in','India','Asia'],['ae','United Arab Emirates','Asia'],['pk','Pakistan','Asia'],['ph','Philippines','Asia'],['sg','Singapore','Asia'],
  ['eg','Egypt','Africa'],['ma','Morocco','Africa'],['za','South Africa','Africa'],['ke','Kenya','Africa'],['tz','Tanzania','Africa'],
  ['ps','Palestine','Asia'],['jo','Jordan','Asia'],['lb','Lebanon','Asia'],['sa','Saudi Arabia','Asia'],['qa','Qatar','Asia'],['bd','Bangladesh','Asia'],['my','Malaysia','Asia'],['np','Nepal','Asia'],['lk','Sri Lanka','Asia'],['ir','Iran','Asia'],['iq','Iraq','Asia'],['sy','Syria','Asia'],['af','Afghanistan','Asia'],
  ['au','Australia','Oceania'],['nz','New Zealand','Oceania'],['fj','Fiji','Oceania'],
].map(([code, name, continent]) => ({ code, name, continent }));
// Full list from the bundled high-detail world map (every mapped country/territory, incl. Palestine)
const geoms: any[] = [worldHi, worldMap].flatMap((m: any) => Object.values(m.objects ?? {}).flatMap((o: any) => o.geometries ?? []));
const fromMap: Country[] = geoms
  .map(g => g.properties ?? {})
  .filter(p => p['hc-key'] && p.name)
  .map(p => ({ code: String(p['hc-key']), name: String(p.name), continent: String(p.continent ?? BASE.find(b => b.code === p['hc-key'])?.continent ?? 'World') }));
const seen = new Set<string>();
export const COUNTRIES: Country[] = [...BASE.filter(b => !fromMap.some(m => m.code === b.code)), ...fromMap]
  .map(c => (c.code === 'ps' ? { ...c, name: 'Palestine' } : c))
  .filter(c => (seen.has(c.code) ? false : (seen.add(c.code), true)))
  .sort((a, b) => a.name.localeCompare(b.name));
/** Instant lookups (was a full-list search on every call). */
const BY_CODE = new Map(COUNTRIES.map(c => [c.code, c]));
export const countryName = (c: string) => BY_CODE.get(c)?.name ?? c.toUpperCase();
export const continentOf = (c: string) => BY_CODE.get(c)?.continent;

export interface Friend { handle: string; name: string; visited: number }
export interface Trip { cities: string[]; month: string; nights: number | null; rating: number; notes: string }
export const emptyTrip = (): Trip => ({ cities: [], month: '', nights: null, rating: 0, notes: '' });
export interface Settings { units: 'km' | 'mi'; sound: boolean; haptics: boolean }
export interface Profile { avatar: string | null; color: string; home: string; bio: string; pinned: string[]; passportCover?: string }
/** Older saves stored one trip per country; wrap those into a list. */
function normTrips(tr: any): Record<string, Trip[]> {
  return Object.fromEntries(Object.entries(tr ?? {}).map(([k, v]) => [k, Array.isArray(v) ? v : v ? [v as Trip] : []]));
}
export interface State {
  user: { name: string; email: string; handle: string } | null;
  theme: ThemeId;
  visited: string[];
  wish: string[];
  friends: Friend[];
  github: string;
  /** When each traveled country was logged (epoch ms). */
  visitedAt: Record<string, number>;
  onboarded: boolean;
  /** Badge ids the user has already been celebrated for; null = not initialized yet. */
  seenBadges: string[] | null;
  /** Bumped when game history changes so badges re-evaluate. */
  gameRev: number;
  /** Trip details per traveled country. */
  trips: Record<string, Trip[]>;
  /** Landmark ids the user has seen. */
  landmarks: string[];
  settings: Settings;
  profile: Profile;
}
const KEY = 'wayfarer.v1';
const seed: State = {
  user: null, theme: 'aurora',
  visited: ['us','mx','ca','gb','fr','es','it','jp','th','ae','pk','cr'],
  wish: ['is','nz','pe','ma','kr','pt'],
  friends: [
    { handle: 'maya.roams', name: 'Maya Torres', visited: 23 },
    { handle: 'jkimtravels', name: 'Jin Kim', visited: 17 },
    { handle: 'sam_outbound', name: 'Sam Patel', visited: 9 },
    { handle: 'lena.atlas', name: 'Lena Fischer', visited: 31 },
  ],
  github: 'bnaeem11373/wayfarer',
  visitedAt: Object.fromEntries(
    ([['us', 2019, 3], ['mx', 2019, 11], ['ca', 2020, 7], ['gb', 2021, 5], ['fr', 2021, 6], ['es', 2022, 8], ['it', 2022, 9],
      ['jp', 2023, 4], ['th', 2024, 1], ['ae', 2025, 2], ['pk', 2025, 12], ['cr', 2026, 3]] as [string, number, number][])
      .map(([c, y, m]) => [c, new Date(y, m - 1, 15).getTime()]),
  ),
  onboarded: false,
  seenBadges: null,
  gameRev: 0,
  trips: {
    jp: [
      { cities: ['Tokyo', 'Kyoto', 'Osaka'], month: '2023-04', nights: 10, rating: 5, notes: 'Cherry blossoms in Kyoto. Ramen at 2am in Shinjuku.' },
      { cities: ['Sapporo', 'Hakodate'], month: '2026-02', nights: 6, rating: 4, notes: 'Snow festival. Best seafood breakfast of my life.' },
    ],
    fr: [{ cities: ['Paris', 'Nice'], month: '2021-06', nights: 7, rating: 4, notes: 'Louvre was packed; Nice beaches made up for it.' }],
    th: [{ cities: ['Bangkok', 'Chiang Mai'], month: '2024-01', nights: 8, rating: 5, notes: 'Night markets every evening.' }],
    pk: [{ cities: ['Lahore', 'Islamabad'], month: '2025-12', nights: 14, rating: 5, notes: 'Family wedding. Badshahi Mosque at sunset.' }],
  },
  settings: { units: 'km', sound: true, haptics: true },
  profile: { avatar: null, color: '#7C5CFF', home: 'us', bio: 'Collecting stamps one country at a time.', pinned: [] },
  landmarks: ['eiffel', 'colosseum', 'trevi', 'sagrada', 'bigben', 'fuji', 'fushimi', 'burj', 'badshahi', 'liberty', 'chichen'],
};
let state: State = (() => {
  try { const r = localStorage.getItem(KEY); if (r) return { ...seed, ...JSON.parse(r) }; } catch { /* ignore */ }
  return seed;
})();
state = {
  ...state,
  theme: (THEMES.some(x => x.id === state.theme) ? state.theme : OLD_THEMES[state.theme as string] ?? 'aurora') as ThemeId,
  trips: normTrips(state.trips),
  settings: { ...seed.settings, ...(state.settings ?? {}) },
  profile: { ...seed.profile, ...(state.profile ?? {}) },
};
const subs = new Set<() => void>();
export const getState = () => state;
/** Permanently remove everything this app stored and return to the login screen. */
export function wipeEverything() {
  try { Object.keys(localStorage).filter(k => k.startsWith('wayfarer')).forEach(k => localStorage.removeItem(k)); } catch { /* ignore */ }
  state = { ...seed, user: null, theme: state.theme, onboarded: false, seenBadges: null };
  try { localStorage.setItem(KEY, JSON.stringify({ theme: state.theme })); } catch { /* ignore */ }
  subs.forEach(f => f());
}
/** Wipe saved data and start over with the sample data (keeps you logged in and your theme). */
export function resetAll() {
  const keep = { user: state.user, theme: state.theme, onboarded: true };
  state = { ...seed, ...keep, seenBadges: null };
  try { localStorage.setItem(KEY, JSON.stringify(state)); localStorage.removeItem('wayfarer.games'); } catch { /* ignore */ }
  subs.forEach(f => f());
}
export function setState(fn: (s: State) => State) {
  state = fn(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  subs.forEach(f => f());
}
export function useStore(): State {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force(n => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return state;
}
export const themeOf = (id: ThemeId) => THEMES.find(t => t.id === id) ?? THEMES[0];
export const tripsOf = (s: State, code: string): Trip[] => s.trips?.[code] ?? [];
export const toUnit = (km: number, u: 'km' | 'mi') => (u === 'mi' ? km * 0.621371 : km);
export const fmtDist = (km: number, u: 'km' | 'mi') => `${Math.round(toUnit(km, u)).toLocaleString('en')} ${u}`;
/** Short form for big numbers: 12.4k */
export const fmtDistK = (km: number, u: 'km' | 'mi') => {
  const v = toUnit(km, u);
  return v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(Math.round(v));
};

/** Headings: rounded system faces (SF Pro Rounded on iPhone, Segoe UI Variable on Windows, Roboto on Android). */
export const SERIF = 'ui-rounded, "SF Pro Rounded", "Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif';
/** Body: clean native UI font on every device. */
export const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
