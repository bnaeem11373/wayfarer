/* Build prompt
App: "Wayfarer" — a mobile-first personal travel tracker.
Art direction: a modern cartographer's field atlas (think a printed National Geographic
atlas plate). Flat colors, hairline dividers, no gradients. Serif display headings
(Georgia stack) with a clean system sans body; tabular numerals for stats.
Themes (4): Atlas (ivory paper, navy ink, brass accent — default, light), Lagoon (pale
aqua, deep teal), Canyon (sand, terracotta), Midnight (dark slate, amber) for dark mode.
Layout: every screen is exactly the phone viewport (100dvh), a top bar and a bottom tab
bar; content never scrolls — long lists paginate instead.
Screens: animated splash logo -> sign up / log in -> Map (2D flat map and 3D draggable
orthographic globe; visited and wish-list countries colored, tap a country to mark it),
Places (Traveled / Wants to go lists, paginated, add + remove with Undo), Friends (add
friend by handle, friend list, leaderboard by countries visited), Achievements (badge
grid with progress), Settings (theme picker, profile, GitHub/store readiness, log out).
Data: stored in localStorage on device; seeded with plausible sample trips.
States: empty lists, invalid login, duplicate friend, all handled in place.
Language: English (en).
*/
import { Shell } from './components/Shell';

if (typeof document !== 'undefined') document.documentElement.lang = 'en';

export const App = () => <Shell />;

export default App;
