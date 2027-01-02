# Map, passport, game maps, stats and opening screen

The Map tab: one engine for the 3D globe and the flat 2D map, in the app's six themes. It also colors US states,
shows the cities from your trips, compares maps with a friend, and replays your trips, in the order you choose and with the cities, states and stops you pick, as a film you can share.
The passport covers are drawn here too, one for each achievement that unlocks one.

- `node build.mjs --out DIR` writes a full preview copy of the site to DIR.
- `node build.mjs` puts the map into the site itself. The site goes live once that reaches `main`.
- `src/worldmap.ts` is the map, `flight.ts` the replay, `video.ts` its video, `covers.tsx` the covers, `splash.tsx` the opening screen, `MapScreen.tsx` the screen.
- `src/passport-card.tsx` is the passport on the profile, `states-map.tsx` the 50 states, `games.tsx` the maps of the matches, `stats.ts` the miles and years.
- `src/photo-links.ts` keeps photos private. The `trip-photos` storage is closed, so the app asks for links that work for a day (only the owner and accepted friends get them) and saves plain addresses on the account. It also removes the place from older photos and puts the photos themselves into the export. The server side is in `server/supabase/migrations/0003_private_photos.sql`.
- `src/passport-page.tsx` is the ID page inside the passport and the window for its photo. `passport-paper.ts` gives the paper a little of the cover's color and decides which stamps show a date (only countries with a dated trip).
- `src/social.tsx` is the Social tab: the podium, you against a friend, the departures board and the postcards. `social-data.ts` works out what they show. Hearts on postcards need `server/supabase/migrations/0004_card_likes.sql`; without it the cards have no heart button. A trip still to come is a plan or confirmed (`booked` on the trip).
- `src/route.ts` is the quick picks and the best route of the replay.
- `src/me.tsx` and `src/me-globe.tsx` are the Me tab.
- A guest can not open the replay. The button shows a lock and offers the page to sign up.
- `src/guest.tsx` asks a guest who comes back whether to start empty or keep the old map, and empties it from Settings.
- The replay lets the owner of the app add stops anywhere in the world. The server decides who that is: `owner: true` in the `app_metadata` of the account, which nobody can set for themselves.
- `src/home.ts` counts the home country as traveled, everywhere but in the replay.
- `src/landmarks.ts` has 100 more landmarks, half of them in the USA, and the spots on the map for all of the later ones.
- `src/countries.json` and `us-shapes.json` are the outlines the app always had, packed smaller by `make-countries.mjs` and `make-us.mjs`.
- Safarpolis, Saap Seedhi and Imposter share one login. Each app logs out and deletes only its own account, and the login goes with the last one (`patchAccounts` here, `server/supabase/migrations/0005_separate_accounts.sql` and the `delete-account` function on the server). A new app on the same login has to be added to `drop_login_if_unused`.
- `src/safety.tsx` is Report and Block on a friend's page (`patchSafety`, `patchBlocks`, `patchSafeCloud`; server side in `0006_safety.sql`). Run `0007_private_profiles.sql` only once the site with these patches is live, and `0008_clean_up.sql` last. `privacy.html`, `terms.html` and `support.html` in the root are the policies, linked by `patchLegal`. If the app starts to store something new, change them and `STORE-LISTING.md` too.
- `patch-app.mjs` swaps these into the built app, whose own source is not in this repository.

The data in `../map-data` is already made. To make it again, run `make-world.py`, then `make-tiles.mjs`.
Sources: Natural Earth 1:10m (borders, lakes, states), GeoNames (234,908 cities and towns, CC BY 4.0)
and geoBoundaries (Palestine, CC BY 4.0). The app's About page carries the credits.
- `src/sw.js` keeps the files of the app on the phone (not photos or anything from an account). The build fills in the version and the list of files. The page itself always comes from the internet first, so nobody stays on an old version.
- The build also lists in `index.html` what the first screen needs, between `<!--start-->` marks, so those files load at once.
- The map stays alive when another tab opens: `sleep` and `wake` in `src/worldmap.ts`.
