/** Your home country counts as traveled everywhere in the app. Only the replay leaves it out of the countries visited. */
import { homeOf, readPlan, whoIs } from './plan';

interface State {
  user?: { handle?: string } | null;
  visited: string[]; wish: string[]; stampOrder?: string[];
  visitedAt?: Record<string, number>; trips?: Record<string, unknown[]>;
  /** `homeAdded` is the home country the app marked as traveled by itself. */
  profile?: { home?: string; homeAdded?: string };
}
/** The one in the profile, or else the one chosen for the replay. */
export const homeCountry = (state: Pick<State, 'user' | 'profile'>): string => (state.user ? state.profile?.home || homeOf(state, readPlan(whoIs(state)))?.key || '' : '');
/** Marked by the app, and nothing in the account says more about it than that you live there. */
export const onlyHome = (state: Pick<State, 'profile' | 'visitedAt' | 'trips'>, code: string) => state.profile?.homeAdded === code && !state.visitedAt?.[code] && !state.trips?.[code]?.length;

/** Every change in the app goes through here. */
export function withHome<S extends State>(state: S): S {
  const home = homeCountry(state), before = state.profile?.homeAdded;
  if (!home) return state;
  let next = state;
  // After moving, the country the app added for you goes again, unless you told more about it.
  if (before && before !== home) {
    const gone = onlyHome(state, before);
    next = { ...next, visited: gone ? next.visited.filter((c) => c !== before) : next.visited, stampOrder: gone ? next.stampOrder?.filter((c) => c !== before) : next.stampOrder, profile: { ...next.profile, homeAdded: undefined } };
  }
  if (!next.visited.includes(home)) {
    next = { ...next, visited: [...next.visited, home], stampOrder: next.stampOrder?.length ? [home, ...next.stampOrder.filter((c) => c !== home)] : next.stampOrder, profile: { ...next.profile, homeAdded: home } };
  }
  return next.wish.includes(home) ? { ...next, wish: next.wish.filter((c) => c !== home) } : next;
}
