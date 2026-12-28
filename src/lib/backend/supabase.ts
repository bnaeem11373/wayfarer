/**
 * Supabase backend: placeholder until the app runs outside the preview (Capacitor or web hosting).
 *
 * To switch over:
 *   1. Create a Supabase project; put its URL + anon key in BACKEND_CONFIG (lib/backend/index.ts).
 *   2. Create tables: profiles, friendships, places, games, rounds (answers, server-only), turns.
 *      Enable Row Level Security so each user reads only their own rows; `rounds` is never readable by clients.
 *   3. Deploy Edge Functions with the same names as GamesApi: create, openTurn, guess, pin, forfeitTurn, reveal, scores.
 *      Port the logic from localGames.ts: it already validates turns, deadlines (server clock) and scoring.
 *   4. Implement each method below with supabase-js calls and set BACKEND_CONFIG.provider = 'supabase'.
 */
import { BackendError, type Backend } from './types';

const notReady = async (): Promise<never> => { throw new BackendError('The online server is not connected yet.'); };

export const supabaseBackend: Backend = {
  name: 'Online (Supabase)',
  auth: { signUp: notReady, signIn: notReady, signInGuest: notReady, signInProvider: notReady, signOut: notReady, deleteAccount: notReady },
  places: { mark: notReady, add: notReady, remove: notReady, saveTrip: notReady, saveTripAt: notReady, deleteTrip: notReady, setLandmark: notReady },
  friends: { add: notReady, remove: notReady },
  games: { create: notReady, openTurn: notReady, guess: notReady, pin: notReady, forfeitTurn: notReady, reveal: notReady, scores: notReady },
  feed: { list: notReady, post: notReady, like: notReady, comment: notReady, remove: notReady, removeComment: notReady, report: notReady, block: notReady, unblock: notReady, blocked: notReady },
};
