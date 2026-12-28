# Wayfarer: travel tracker

Mobile travel tracker: 3D globe and 2D map, Traveled / Wants to go lists with trip details,
50 landmarks, friends and leaderboard, achievements, stats and year in review, a world feed,
and two games (Mystery Country with Outline/Flag/Capital/Landmark modes, and Pin Drop Duel).

## Run it on your computer
1. Install Node.js 20 or newer from https://nodejs.org
2. In this folder run:
   npm install
   npm run dev
3. Open the address it prints (usually http://localhost:5173).

## Put it online (Vercel)
1. Push this folder to your GitHub repo.
2. On vercel.com: Add New > Project > import the repo.
3. Framework: Vite. Build command: npm run build. Output folder: dist. Deploy.

## Test logins (remove before publishing)
- demo@wayfarer.app / Travel2026!
- bilal@admin.com / admin1
Both are in src/lib/backend/local.ts and src/components/Screens.tsx.

## Project layout
- src/components: screens (map, places, friends, awards, feed, settings, home/profile)
- src/components/Globe3D.tsx: the custom canvas 3D globe (rotation, zoom, labels, taps)
- src/components/games: Mystery Country, Pin Drop Duel, flags and capitals
- src/lib/store.ts: themes, countries, saved state
- src/lib/backend: data layer. index.ts holds BACKEND_CONFIG; switch provider to 'supabase'
  once supabase.ts is implemented. localGames.ts and localFeed.ts are the logic to port to the server.
- src/lib/moderation.ts: feed bad-word filter (also run it on the server)

## Credits
Map data: Highcharts Maps (Natural Earth). Palestine boundary: geoBoundaries, CC BY 4.0.

## Before the app stores
- Remove the test logins
- Connect the Supabase backend (accounts, friends, feed, online games, moderation queue)
- Wrap with Capacitor for iOS and Android
