# START HERE (instructions for Grok)

You are taking over **Wayfarer**, a React + TypeScript + Vite travel app. The owner, Bilal, gave you this project as a zip file in chat.
He is not a developer. He will copy your files into his folder and run the commands you give him.

## How we work (important)
1. **Read first:** `PROJECT_NOTES.md` (full rules and features), then `README.md` and `server/SETUP.md`.
   Its **Rules** section is a list of requirements. Don't break them.
2. **One task at a time.** Do the tasks below in order. Finish one, then wait for Bilal to say it works before starting the next.
3. **Always send whole files.** For every file you change, send the **full file** with its **exact path** (for example `src/components/MapView.tsx`).
   Never send partial snippets, "..." placeholders or "add this somewhere" instructions.
4. **List every change** at the end of each answer:
   - Files changed (path), files added (path), files deleted (path).
5. **Small, focused changes.** Don't rewrite or redesign working features. The Passport (stamps, flipbook), share cards,
   the 6 themes, the 4-tab layout, the account menu and the map toggles are finished.
6. **Commands:** give Bilal exact commands to paste into a terminal (he uses Windows). If he sends you an error, fix only what the error needs.
7. **Secrets:** never put keys or passwords in code. Never ask for the Supabase service_role key or database password.

## Task 1. Make sure it runs on Bilal's computer
- Tell Bilal how to install Node.js (LTS) if he doesn't have it.
- He unzips the project, opens a terminal in the `wayfarer` folder and runs `npm install`, then `npm run dev`, then `npm run build`.
- This copy has never been built outside the original editor, so expect a few small errors. Fix them from the output he sends you.

## Task 2. Remove the test logins
- In `src/lib/backend/local.ts`, delete the special cases for `the demo account` / `(removed)` and `the admin test account` / `(removed)`.
- In `src/components/Screens.tsx`, remove the `DEMO` constant and the "Fill in demo account" button.
- Keep "Continue as guest".

## Task 3. Put it on GitHub (needs Bilal)
- Walk him through it without the command line: create a new repo on github.com, then drag the contents of the `wayfarer` folder onto the
  "uploading an existing file" page. **Don't upload `node_modules` or `dist`.**
- From then on, changed files can be uploaded the same way (or with GitHub Desktop, if he prefers).

## Task 4. Connect Supabase (needs Bilal)
- Ask Bilal for his Supabase **Project URL** and **anon public key** only.
- Tell him to run `server/supabase/migrations/0001_schema.sql`, then `0002_seed_reference_data.sql`, in the Supabase SQL Editor,
  and follow the rest of `server/SETUP.md` (auth providers, `avatars` bucket, deploy `delete-account`).
- In the app: `npm install @supabase/supabase-js`, copy `server/app/supabase.ts` over `src/lib/backend/supabase.ts`,
  set `BACKEND_CONFIG` in `src/lib/backend/index.ts` (`provider: 'supabase'`), and call `restoreSession()` in `src/main.tsx` before rendering.
- Put the URL and anon key in `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), read them with `import.meta.env`, and make sure `.env` is in `.gitignore`.
- If any SQL fails when Bilal runs it, send him the corrected full file.

## Task 5. Deploy to Vercel (needs Bilal)
- vercel.com, then Add New, then Project, then import the GitHub repo. Framework: Vite, build `npm run build`, output `dist`.
- Add the two `VITE_SUPABASE_*` environment variables in Vercel.
- Add the Vercel URL to Supabase: Authentication > URL Configuration (Site URL + Redirect URLs).

## Task 6. Next features (from PROJECT_NOTES.md section 9)
- Taiwan and Hong Kong as tappable map areas (same approach as `src/lib/palestine.ts`).
- Close the Outline-mode gap: serve outlines by a per-game random id instead of the country code.
- Wrap with Capacitor for iOS and Android (`npx cap init`, add ios/android, app icon from Settings > About > "Download app icon").

## Checks before you say a task is done
- `npm run build` passes with no TypeScript errors.
- Every screen fits the phone with **no page scrolling** (only lists scroll).
- Nothing sits in the bottom center of the map (the + button overlaps it).
- The 3D globe is centered, spins fully, zooms, keeps country names while spinning, and taps land correctly (PROJECT_NOTES.md section 6).
- No secrets in the code.
