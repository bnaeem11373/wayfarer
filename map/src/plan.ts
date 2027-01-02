/** What someone chose for the replay. It stays on the phone. */
import type { Plan } from './RoutePlanner';
import { isPlace, type Place } from './trips';

const PLAN_KEY = 'wayfarer.replay-route.';
export const readPlan = (who: string): Plan => {
  const plan: Plan = { order: [], off: [], extra: [], places: {}, home: true, back: false, homeAt: null, dates: false, title: '' };
  try {
    const saved = JSON.parse(localStorage.getItem(PLAN_KEY + who) ?? '{}');
    if (Array.isArray(saved.order)) plan.order = saved.order;
    if (Array.isArray(saved.off)) plan.off = saved.off;
    if (Array.isArray(saved.extra)) plan.extra = saved.extra.filter((x: any) => typeof x?.id === 'string' && typeof x.key === 'string');
    if (saved.home === false) plan.home = false;
    if (saved.back === true) plan.back = true;
    if (saved.dates === true) plan.dates = true;
    // An earlier version only knew the country.
    if (isPlace(saved.homeAt)) plan.homeAt = saved.homeAt;
    else if (typeof saved.homeKey === 'string' && saved.homeKey) plan.homeAt = { key: saved.homeKey };
    for (const [id, x] of Object.entries<any>(saved.places ?? {})) if (Array.isArray(x?.off) && Array.isArray(x.add)) plan.places[id] = { off: x.off, add: x.add.filter(isPlace) };
    if (typeof saved.title === 'string') plan.title = saved.title;
  } catch { /* an unreadable plan starts over */ }
  return plan;
};
export const savePlan = (who: string, plan: Plan) => {
  try { localStorage.setItem(PLAN_KEY + who, JSON.stringify(plan)); } catch { /* full or private storage: the choice still works now */ }
};
const GUEST = 'guest@wayfarer.app';
interface Person { user?: { handle?: string; email?: string } | null; profile?: { home?: string } }
export const whoIs = (state: Person) => state.user?.handle ?? 'guest';
export const isGuest = (state: Person) => state.user?.email === GUEST;
/** Home as chosen for the replay, or else the country in the profile. A guest has no replay, so an old choice no longer counts. */
export const homeOf = (state: Person, plan: Plan | null): Place | null => (isGuest(state) ? null : plan?.homeAt) ?? (state.profile?.home ? { key: state.profile.home } : null);
