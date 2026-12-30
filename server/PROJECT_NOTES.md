# Wayfarer: Project notes

Read this first before working on Wayfarer. It explains what the app does, how it's built, and the rules and decisions behind it, so you can continue where the last session left off. **Treat the "Rules" section as requirements.**

---

## 1. What Wayfarer is
A mobile travel-tracking app for iPhone and Android. Users mark countries they've **traveled** to or **want to go** to on a 3D globe or 2D map, log trip details, collect landmarks and badges, compare travel with friends, play geography games against friends, and post text updates to a world feed.

- **Owner:** Bilal Naeem
- **Status:** works fully on one device today (data saved in the browser). The online server (Supabase) is written but not connected yet. See `server/SETUP.md`.
- **Target:** Apple App Store and Google Play, wrapped with Capacitor.
- **Name:** "Wayfarer" is a working name. Shorter names checked and not found on the App Store: Pinterra, Earthstamp, Mapquill, Pinroam, Globenote, Roamquill, Mapsail. Not decided yet.

---

## 2. Tech stack
- **React 18 + TypeScript**, built with **Vite**. Single-page app, no router; tabs are switched in `Shell.tsx`.
- **Highcharts Maps** (`highcharts`, `@highcharts/map-collection`) for the **2D map**, the Pin Drop game map and Mystery Country outlines. World data: `custom/world.topo.json` (light) and `world-highres.topo.json` (detailed). 212 countries.
- **The 3D globe is custom canvas code** (`src/components/Globe3D.tsx`), **not Highcharts**. See section 6.
- **proj4** is registered for Highcharts lat/lon.
- **No other UI libraries.** All styles are inline React styles; icons are inline SVG.
- **Fonts:** system fonts only (rounded `ui-rounded` / SF Pro Rounded / Segoe UI Variable for headings; `system-ui` for body). No web fonts.
- **Sounds** are generated with the Web Audio API (`src/lib/feedback.ts`), so there are no audio files.
- **Flags** are drawn as SVG in code (`src/components/games/quiz.tsx`), so there are no image files.

---

## 3. Folder map
```
src/
  App.tsx                 thin entry; renders <Shell/>
  main.tsx                loads highcharts-setup, renders App
  components/
    Shell.tsx             app frame, header, bottom tab bar, iPhone mock frame on desktop, lazy-loaded screens, crash safety net
    Screens.tsx           Splash, Auth (login/sign-up), Settings main list + Appearance (theme picker)
    SettingsPages.tsx     Settings sub-pages: Sound & vibration, Privacy & blocking, Your data, About, Delete account, Privacy/Terms
    ProfileMenu.tsx       header avatar menu: Edit profile, Settings, Log out (with confirm)
    QuickAdd.tsx          the floating + sheet: search a country, then I've been here / I want to go / Log a trip
    SocialView.tsx        Social tab: switch between Friends & games and World feed
    MeView.tsx            Me tab: profile card (tap to edit), Passport card, Awards + Stats tiles, Share my travel card
    ShareCard.tsx         1080x1350 PNG share cards (My travels / Passport / This year)
    passport/             PassportView, FlipBook (cover + page-turn animation), Stamp (real country outline stamps), covers.tsx (10 covers)
    MapView.tsx           Map tab: 2D (Highcharts) / 3D (Globe3D) toggle, search, layer toggles (Traveled / Wants to go / Landmarks), country + landmark cards
    Globe3D.tsx           custom canvas 3D globe
    ProfileView.tsx       edit profile (photo or initials avatar, color, home country, bio, pinned badges); exports Avatar
    PlacesView.tsx        Places tab: Traveled / Wants to go / Landmarks; sort by Continent or A to Z; scrolls
    LandmarksPanel.tsx    50 landmarks with region filters; scrolls
    TripSheet.tsx         a country's visits list + visit editor (multiple trips per country)
    FriendsView.tsx       Leaderboard / Games / Add friends
    FriendProfile.tsx     friend comparison page (shared countries diagram, head-to-head, Challenge, small "Remove friend")
    AchievementsView.tsx  badges by group with paging
    StatsView.tsx         Travel stats + Year in review
    FeedView.tsx          World feed (Everyone/Friends), posts, likes, comments, report/block sheet; scrolls
    Celebrations.tsx      confetti + badge/win pop-ups; NewCountry.tsx = passport-stamp pop-up
    Onboarding.tsx        3-step first-time walkthrough
    SafeScreen.tsx        error boundary per screen ("hit a snag" + Try again)
    games/                GamesPanel, MysteryCountry, PinDropDuel, GameMap, geo.ts (shapes/centers/distance), quiz.tsx (flags+capitals), ui.tsx
  lib/
    store.ts              all on-device state (useStore/setState), themes, country list, fonts, distance units
    backend/              data layer (see section 5)
    badges.ts             all badge definitions (computed from state + game history)
    landmarks.ts          50 landmarks
    palestine.ts          Palestine outline (Gaza + West Bank) from geoBoundaries (CC BY 4.0)
    moderation.ts         bad-word filter
    feedback.ts           sounds + vibration
    appIcon.ts            app icon (SVG) + 1024px PNG export
server/                   Supabase setup package (SQL, Edge Function, app/supabase.ts, SETUP.md)
```

---

## 4. Rules (requirements)

### Layout
- **Every screen fits the phone screen with no page scrolling.** The only exceptions are the **lists**: Places (Traveled / Wants to go), Landmarks, the Feed, comments, and the Add friends list. Those scroll *inside their own area* while headers, tabs, search and filters stay fixed.
- Designed for an iPhone Pro Max–size screen (440×956 pt). On desktop the app shows inside an iPhone frame that scales to fit the window. Account for that scaling in anything that measures the screen (see the 3D globe notes).
- Bottom tab bar: **Map · Places · [ + ] · Social · Me**. The glowing **+** in the middle opens QuickAdd. The app opens on the **3D map**.
- Social = Friends & games / World feed. Me = profile, Passport, Awards, Stats, share card. Awards, Stats, Passport and Settings are sub-screens and keep **Me** highlighted in the tab bar.
- Header right side: only the **avatar**, which opens the account menu (Edit profile, Settings, Log out with confirm). No separate gear button.
- Map legend at the bottom of the map: **Traveled** and **Wants to go** stacked on the left, **Landmarks** on the right. Each is a toggle that hides/shows that layer on both 2D and 3D. Nothing may sit in the bottom center (the + button overlaps it).
- A **Back** button appears in the header on every tab except Map.

### Look and feel
- Six nature themes in `store.ts`, 3 dark and 3 light: dark **Northern Lights** (default), **Rainforest**, **Deep Sea**; light **Glacier**, **Lagoon**, **Meadow**. Each theme has `dark` and `danger` (a readable red for errors / Log out / Delete). Every text color passes WCAG AA contrast: keep it that way if you change colors. Never hard-code red; use `t.danger`. Old saved theme ids are mapped to a new one on load.
- The theme picker (Settings → Appearance) shows a Dark row and a Light row with mini globe previews.
- "Flashy" is wanted: glows, shimmering page titles, confetti, smooth transitions, button press animation.
- No emoji in the interface; icons are inline SVG.
- Fonts must stay readable and friendly (rounded system fonts).

### Countries and map
- **Every country must have its name shown on the maps and in lists.** On the 3D globe, labels skip any that would overlap, and biggest countries win. Zooming reveals the rest.
- **Palestine must appear as a country made of Gaza and the West Bank**, on the 2D map, the 3D globe, search, Pin Drop and Mystery Country. The base map doesn't include it; it's added from `lib/palestine.ts` and drawn on top. Keep the credit "Palestine boundary: geoBoundaries (CC BY 4.0)" in Settings. The Mystery Country answer for its capital is "Jerusalem (East)".
- **Not done yet:** Taiwan and Hong Kong aren't separate shapes on the base map.
- Every country can be tapped on both maps. The country card offers Traveled / Wants to go / Clear plus Trip details.

### Places
- Sort switch: **Continent** (grouped under headings in this order: Africa, Asia, Europe, North America, Oceania, South America, then A–Z inside each group) or **A to Z** (one flat list). Both show the same countries.
- Multiple trips per country (month, nights, 1–5 stars, up to 8 cities, 280-character notes). The earliest dated trip sets the country's date used in stats.
- Seeing a landmark also marks its country Traveled.

### Friends
- Tap a friend (leaderboard or Add friends) to open their **comparison page**. **Remove friend** is a small underlined link at the bottom of that page, with a second tap to confirm. There's no × button on the list.

### Games (Friends → Games)
- **Mystery Country:** modes **Outline / Flag / Capital / Landmark**; answer styles **6 choices** (one pick, short timer, speed bonus: 500 points + up to 500 for speed) or **Type it** (6 guesses, distance + direction hints, continent hint after 2 wrong guesses, first letter after 4).
- **Pin Drop Duel:** tap where a city is on a map with no labels; points = `1000 × e^(−km/1500)`. The map allows **zoom up to 5×**, plus panning; double-tap zoom is off.
- **5 or 10 rounds**, with a **head-to-head record** per opponent (wins/draws/losses, win streak).
- **Anti-cheat rules (must keep):**
  - Both players get the same questions, locked when the game starts.
  - Timed turns; the deadline is fixed when the turn opens and doesn't reset.
  - **Leaving the app during a turn = no answer and 0 points** (even if a guess was already made). Running out of time works the same way.
  - A "Pass to [name]" cover screen between turns; your opponent's answers stay hidden until both have played the round.
  - Answers can only be picked from the real country list.
  - The game screens never get the answer. All game logic goes through `api.games` (`lib/backend/localGames.ts` today, the Supabase functions online).

### Feed
- Text only: **no photos, no links**. Posts up to 280 characters, comments up to 200. A 15-second cooldown between posts.
- Posts show **only the first name**, avatar or initial, and home country.
- **Bad-word filter** (`lib/moderation.ts`): masks swears and slurs, including look-alike spellings (sh1t, f.u.c.k, fuuuck), without blocking words like Pakistan, Hitchcock, Dickinson, cocktail or raccoon. **It must also run on the server** (it's in the SQL).
- Likes and comments; delete your own posts and comments.
- **Everyone / Friends** switch; friends' posts get a "Friend" tag.
- **Report** (5 reasons) and **Block** on other people's posts and comments, required by the App Store and Google Play. Reported content hides for the reporter right away, and anything with 3+ reports hides for everyone. Unblock in Settings → Blocked users.

### Accounts and settings
- Login: email/password, Apple, Google, **Continue as guest**.
- **Log out** is in two places: the header avatar menu and the bottom of Settings (both confirm first). Logging out returns to the login screen; the next login starts on the map.
- **Delete account** (required by Apple and Google): Settings → Delete account. It lists what gets removed, offers an export first, and requires typing DELETE.
- Settings also has: themes, km/mi, sound on/off, vibration on/off, GitHub repo link, export data (JSON), reset to sample data, Blocked users, Privacy policy and Terms (**drafts, need review**; the contact email `privacy@wayfarer.app` is a placeholder), and a download for the 1024px app icon.

---

## 5. Data layer (important)
- **Every screen talks to data only through `api`** (`src/lib/backend/index.ts`). Don't write to the store directly from new screens.
- `types.ts` defines the contract: `auth`, `places`, `friends`, `games`, `feed`.
- `local.ts` (+ `localGames.ts`, `localFeed.ts`) is the on-device version used today.
- `supabase.ts` is a placeholder. The full version is in `server/app/supabase.ts`. To go online: install `@supabase/supabase-js`, copy that file over, fill in `BACKEND_CONFIG` (URL + **anon** key) and set `provider: 'supabase'`. Steps are in `server/SETUP.md`.
- Online, answers live in the `game_rounds` table, which no phone can read; scoring and deadlines run on the server.
- **Never put the Supabase `service_role` key or the database password in the app or the repo.**

---

## 6. The 3D globe (`Globe3D.tsx`)
**Read this before changing it.** The globe was rebuilt from scratch after repeated breakage.

- Draws on a canvas using an orthographic projection. It's always a perfect circle that fits its box.
- **Sizing:** it measures `offsetWidth/offsetHeight` (layout size), **not** `getBoundingClientRect`. The preview's iPhone frame is scaled down with CSS, and measuring the scaled size made it off-center and put taps in the wrong place. Pointer positions are divided by the current scale for the same reason.
- **Motion:** full 360° spin with no limit; tilt up to ±85°. Dragging eases toward the finger. A flick keeps gliding and slows naturally. **Auto-spin resumes 7 seconds after the last touch** (eases in over 1.5s), including when zoomed in, and pauses while a country card is open.
- **Zoom:** pinch, mouse wheel, and + / − / "whole globe" buttons; 1× to 6×. Search flies to the country and zooms in a little.
- **Labels:** every visible country is labeled, biggest first, skipping overlaps and fading near the edge. Labels must stay visible while it rotates.
- Countries that wrap behind the globe follow its curved edge.
- It redraws only when something changed. Palestine is drawn last so it's on top and wins taps.
- **Things that broke before (don't do these):** swapping between two map datasets mid-spin, which caused stutter and made labels disappear; hiding labels while moving; Highcharts' orthographic `fitToGeometry`, which zoomed into empty ocean; and sizing the background circle with CSS, which stretched it into an oval.

---

## 7. Badges (33 total), in `lib/badges.ts`
Groups: **Travel, Regions, Sights (landmarks), Games, Social.** Examples: First stamp, Explorer, Globetrotter, Half century, Continental, All six, South America sweep, Nordic circle, Gulf hopper, Sightseer, Postcard collector, Seven wonders, La dolce vita (Colosseum + Pisa + Trevi), Falls chaser, Five corners, First victory, On fire (3 wins in a row), Flag master, Capital pro, Sharpshooter, Tour guide, Social, Rivalries, Climber. New badges trigger a confetti pop-up; already-earned ones don't pop up again.

---

## 8. Sample data and test logins
- Sample data: 12 traveled countries with dates from 2019 to 2026, a wish list, 4 friends (Maya, Jin, Sam, Lena), 2 Japan trips, 11 seen landmarks, and 8 feed posts.
- **Test logins, to remove before publishing:**
  - `the demo account` / `(removed)`
  - `the admin test account` / `(removed)`
  - They're in `src/lib/backend/local.ts` and `src/components/Screens.tsx` (the "Fill in demo account" link). **Keep the GitHub repo private until they're removed.**

---

## 9. To-do list (not done yet)
1. Remove the test logins.
2. Connect Supabase (see `server/SETUP.md`), then test online games, friends and the feed between two phones.
3. Add Taiwan and Hong Kong as tappable map areas.
4. Close the Outline-mode gap: online, the outline is identified by its country code, so serve it by a random id instead.
5. Have the privacy policy and terms reviewed, and replace the placeholder contact email.
6. Wrap with Capacitor for iOS and Android; add Apple/Google sign-in keys and push notifications ("your turn").
7. Ideas suggested but not built: flight arcs on the globe, a starfield and day/night shadow, a daily challenge, landmark photos, unlockable passport covers, remembering map layer toggles, a light/dark quick switch, flags with emblems (Mexico, Brazil, USA…), and a moderation review screen.

---

## 10. How to work on it
- `npm install`, then `npm run dev`. Build with `npm run build`.
- Keep files under about 300 lines; split into components or hooks when they grow.
- After changing the globe, test: does it sit centered, rotate fully, zoom, keep labels while spinning, and register taps in the right place? Check both on desktop (inside the iPhone frame) and on a real phone.
- New screens: add the tab in `Shell.tsx` (`TABS`, `NAV`), lazy-load it, and keep it fitting the screen without scrolling.
