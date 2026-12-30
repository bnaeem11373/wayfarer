# Wayfarer: Supabase setup guide

This package connects Wayfarer to a real online server so accounts, friends, the feed and
turn-based games work between different phones. About 30–45 minutes the first time.

## What's in this package
| File | What it is |
|---|---|
| `supabase/migrations/0001_schema.sql` | All tables, security rules, and the server-side game, feed and friend logic |
| `supabase/migrations/0002_seed_reference_data.sql` | 213 countries (incl. Palestine), 188 capitals, 60 flags, 50 landmarks, 36 Pin Drop cities |
| `supabase/functions/delete-account/index.ts` | Server function that fully deletes an account (Apple/Google requirement) |
| `app/supabase.ts` | Drop-in replacement for `src/lib/backend/supabase.ts` in the app |

---

## Step 1: Create the project
1. Go to **supabase.com** → **Sign in with GitHub**.
2. **New project** → name `wayfarer` → set a database password (save it) → pick the region nearest you → **Create**.
3. Wait ~2 minutes for it to finish.

## Step 2: Build the database
1. Left menu → **SQL Editor** → **New query**.
2. Open `0001_schema.sql`, copy all of it, paste, click **Run**. You should see "Success. No rows returned".
3. New query again → paste `0002_seed_reference_data.sql` → **Run**.
4. Check: left menu → **Table Editor** → `countries` should show 213 rows, `landmarks` 50.

## Step 3: Turn on sign-in methods
Left menu → **Authentication** → **Providers**:
- **Email**: on by default. For testing, you can turn off "Confirm email" so sign-up works instantly. Turn it back on before launch.
- **Anonymous**: turn on (powers "Continue as guest").
- **Apple** and **Google**: optional for now. Each needs keys from Apple/Google developer accounts; Supabase shows the steps on each provider's page.

Then **Authentication** → **URL Configuration** → set **Site URL** to where the app runs
(e.g. `http://localhost:5173` while testing, your Vercel address later).

## Step 4: Profile photos
Left menu → **Storage** → **New bucket** → name `avatars` → **Public bucket** on → Create.
Then **Policies** on the bucket → New policy → "Allow users to upload to their own folder":
- Allowed operation: INSERT, UPDATE, DELETE
- Target roles: authenticated
- Policy: `(storage.foldername(name))[1] = auth.uid()::text`

## Step 5: Deploy the delete-account function
Easiest without installing anything:
1. Left menu → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Name it `delete-account`, paste `functions/delete-account/index.ts`, **Deploy**.

(Or with the Supabase CLI: `supabase functions deploy delete-account`.)

## Step 6: Connect the app
1. In the app folder: `npm install @supabase/supabase-js`
2. Replace `src/lib/backend/supabase.ts` with `app/supabase.ts` from this package.
3. In Supabase → **Project Settings** → **API**, copy **Project URL** and the **anon public** key.
4. Open `src/lib/backend/index.ts` and set:
   ```ts
   export const BACKEND_CONFIG = {
     provider: 'supabase',
     supabaseUrl: 'https://YOUR-PROJECT.supabase.co',
     supabaseAnonKey: 'YOUR-ANON-KEY',
   };
   ```
   The anon key is meant to be in the app. **Never** put the `service_role` key or your database password in the app.
5. In `src/main.tsx`, before rendering, add:
   ```ts
   import { restoreSession } from './lib/backend/supabase';
   void restoreSession();
   ```
6. Remove the test logins (`the demo account`, `the admin test account`): they only exist in `local.ts` and `Screens.tsx` ("Fill in demo account" link).
7. `npm run dev` and sign up with a real email.

## Step 7: Test with a friend
1. Both of you sign up (two phones, or one phone + one computer).
2. Friends tab → Add friends → type the other person's @handle. When they add you back, you're friends.
3. Friends → Games → pick the friend → start a game. Each of you plays your turn on your own device; the round reveals once both have played.
4. Post in the Feed, like and comment from the other account, try Report and Block.

---

## How cheating is prevented (online)
- **Answers never reach the phone.** They're stored in `game_rounds`, which has no read access for any user. Phones only get the prompt (flag, capital, landmark name, city name) and the six choices.
- **Server clock.** `open_turn` stamps the deadline with the server's time. Answers after the deadline (plus 1.5s for network delay) are rejected and scored 0. Re-opening a turn never resets it.
- **Server scoring.** Phones send only a guess or a pin; the server computes points and totals.
- **Hidden until both play.** `reveal_round` refuses until both players have finished the round, and each player can only read their own turn rows.
- **Valid answers only.** Guesses must be a real country and, in 6-choice mode, one of the six offered.
- **Leaving the app** calls `forfeit_turn`: no answer, 0 points.
- **Known gap:** in **Outline** mode the outline is identified by its country code, so a technical player could read it. For strict play, serve outlines as a per-game random id or a server-drawn SVG. Flag, Capital, Landmark and Pin Drop modes don't have this gap.

## Moderation (required by Apple and Google for public posts)
- The bad-word filter runs **on the server** in `post_feed` / `comment_feed`, so a modified app can't skip it. Links and images are rejected; posting is limited to once every 15 seconds.
- Reports land in the `reports` table. A post or comment with 3+ reports is hidden for everyone automatically.
- **You must review reports.** In Table Editor → `reports`, filter `status = open`. To remove content: set `feed_posts.hidden = true` (or delete it) and set the report's `status` to `removed`. Do this regularly. The App Store expects timely action.
- To add or remove filtered words: edit the `bad_words` table (`strong = true` matches inside other words, `false` only whole words).

## Delete account
Settings → Delete account calls the `delete-account` function, which removes all of the user's rows (profile, trips, places, landmarks, friends, blocks, games, posts, comments, likes, reports), their photo, and their login.

## Free tier notes
Supabase's free plan is enough for testing and a small launch. Free projects pause after a period of no activity; check Supabase's current limits and pricing before launch, as they change.

## Before the app stores
- Turn "Confirm email" back on.
- Set up Apple and Google sign-in (Apple requires "Sign in with Apple" if you offer Google sign-in on iOS).
- Replace the draft privacy policy and terms in the app with reviewed versions, and use a real contact email.
- Wrap the app with Capacitor for iOS/Android; add the app's custom URL to **Authentication → URL Configuration → Redirect URLs** so Apple/Google sign-in returns to the app.
