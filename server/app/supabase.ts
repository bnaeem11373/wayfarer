/**
 * Supabase backend: replaces the placeholder src/lib/backend/supabase.ts.
 * Same contract as local.ts, so no screen code changes.
 *
 * Setup:
 *   1. npm install @supabase/supabase-js
 *   2. Put your Project URL and anon public key in src/lib/backend/index.ts (BACKEND_CONFIG)
 *      and set provider: 'supabase'.
 *
 * How it stays in sync with the screens:
 *   Screens read the on-device store (useStore). Every write here goes to the server first,
 *   then updates the store. On sign-in, pullAll() loads the user's data from the server.
 *   The server is the source of truth; the store is a fast local copy.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getState, setState, wipeEverything, type Trip } from '../store';
import { BACKEND_CONFIG } from './index';
import {
  BackendError, type Backend, type FeedPost, type GameInfo, type GameOptions, type GuessResult,
  type PinResult, type RoundPrompt, type RoundReveal, type User,
} from './types';

let sb: SupabaseClient | null = null;
const client = () => {
  if (!sb) {
    if (!BACKEND_CONFIG.supabaseUrl || !BACKEND_CONFIG.supabaseAnonKey) throw new BackendError('The online server is not configured yet.');
    sb = createClient(BACKEND_CONFIG.supabaseUrl, BACKEND_CONFIG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  }
  return sb;
};
/** Turn Supabase/Postgres errors into the short messages the screens show. */
const ok = <T,>(r: { data: T; error: any }): T => {
  if (r.error) throw new BackendError((r.error.message || 'Something went wrong.').replace(/^.*?:\s*/, '').replace(/\.$/, '') + '.');
  return r.data;
};
const uid = async () => {
  const { data } = await client().auth.getUser();
  if (!data.user) throw new BackendError('Log in first.');
  return data.user.id;
};
const ms = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : 0);

/* ---------- Load everything for the signed-in user into the on-device store ---------- */
async function pullAll(): Promise<User> {
  const c = client(); const id = await uid();
  const [prof, places, trips, seen, board] = await Promise.all([
    c.from('profiles').select('*').eq('id', id).single(),
    c.from('places').select('code, kind, first_visit, created_at').eq('user_id', id),
    c.from('trips').select('*').eq('user_id', id).order('month', { ascending: false, nullsFirst: false }),
    c.from('landmarks_seen').select('landmark_id').eq('user_id', id),
    c.from('leaderboard').select('*'),
  ]);
  const p = ok(prof) as any;
  const pl = ok(places) as any[]; const tr = ok(trips) as any[];
  const tripMap: Record<string, Trip[]> = {};
  for (const t of tr) (tripMap[t.code] ??= []).push({ cities: t.cities ?? [], month: t.month ?? '', nights: t.nights, rating: t.rating ?? 0, notes: t.notes ?? '', id: t.id } as Trip & { id: string });
  setState(st => ({
    ...st,
    user: { name: p.name, email: '', handle: p.handle },
    theme: p.theme ?? st.theme,
    visited: pl.filter(x => x.kind === 'visited').map(x => x.code),
    wish: pl.filter(x => x.kind === 'wish').map(x => x.code),
    visitedAt: Object.fromEntries(pl.filter(x => x.kind === 'visited').map(x => [x.code, ms(x.first_visit ?? x.created_at)])),
    trips: tripMap,
    landmarks: (ok(seen) as any[]).map(x => x.landmark_id),
    friends: (ok(board) as any[]).filter(x => x.id !== id).map(x => ({ handle: x.handle, name: x.name, visited: Number(x.visited) })),
    settings: { ...st.settings, ...(p.settings ?? {}) },
    profile: { ...st.profile, avatar: p.avatar_url, color: p.color, home: p.home ?? st.profile.home, bio: p.bio ?? '', pinned: p.pinned_badges ?? [] },
  }));
  return { id, name: p.name, email: '', handle: p.handle };
}

/* Trip ids: the store keeps them on each trip object so edits/deletes hit the right row */
type TripRow = Trip & { id?: string };
const tripAt = (code: string, i: number) => (getState().trips?.[code] ?? [])[i] as TripRow | undefined;

/* Feed: shape server rows into the app's FeedPost */
async function loadFeed(): Promise<FeedPost[]> {
  const c = client();
  const posts = ok(await c.from('feed_view').select('*').order('created_at', { ascending: false }).limit(100)) as any[];
  if (!posts.length) return [];
  const ids = posts.map(p => p.id);
  const [cm, lk] = await Promise.all([
    c.from('feed_comments').select('id, post_id, body, created_at, author, profiles:author(handle, first_name, color, avatar_url, home)').in('post_id', ids).eq('hidden', false).order('created_at'),
    c.from('feed_likes').select('post_id, user_id, profiles:user_id(handle)').in('post_id', ids),
  ]);
  const comments = ok(cm) as any[]; const likes = ok(lk) as any[];
  return posts.map(p => ({
    id: p.id, text: p.body, at: ms(p.created_at),
    author: { handle: p.handle, first: p.first_name, color: p.color, avatar: p.avatar_url, home: p.home },
    likes: likes.filter(l => l.post_id === p.id).map(l => l.profiles?.handle).filter(Boolean),
    comments: comments.filter(x => x.post_id === p.id).map(x => ({
      id: x.id, text: x.body, at: ms(x.created_at),
      author: { handle: x.profiles?.handle, first: x.profiles?.first_name, color: x.profiles?.color, avatar: x.profiles?.avatar_url, home: x.profiles?.home },
    })),
  }));
}

/** Game ids map to server rows; the app passes player names, online we resolve the friend's handle. */
const friendHandleByName = (name: string) => getState().friends.find(f => f.name === name || f.handle === name.replace(/^@/, ''))?.handle;

export const supabaseBackend: Backend = {
  name: 'Online (Supabase)',

  auth: {
    async signUp(name, email, password) {
      if (name.trim().length < 2) throw new BackendError('Enter your name.');
      ok(await client().auth.signUp({ email, password, options: { data: { name: name.trim() } } }));
      return pullAll();
    },
    async signIn(email, password) {
      ok(await client().auth.signInWithPassword({ email, password }));
      return pullAll();
    },
    async signInGuest() {
      // Supabase anonymous sign-in (enable it under Authentication > Providers > Anonymous)
      ok(await client().auth.signInAnonymously({ options: { data: { name: 'Guest' } } }));
      return pullAll();
    },
    async signInProvider(p) {
      // Opens Apple/Google; the app returns here and the session is restored on launch
      ok(await client().auth.signInWithOAuth({ provider: p, options: { redirectTo: window.location.origin } }));
      return new Promise<User>(() => { /* page navigates away */ });
    },
    async signOut() {
      await client().auth.signOut();
      setState(st => ({ ...st, user: null }));
    },
    async deleteAccount() {
      ok(await client().functions.invoke('delete-account'));
      await client().auth.signOut();
      wipeEverything();
    },
  },

  places: {
    async mark(code, kind) {
      const id = await uid(); const c = client();
      if (kind === 'none') ok(await c.from('places').delete().eq('user_id', id).eq('code', code));
      else ok(await c.from('places').upsert({ user_id: id, code, kind }));
      setState(st => ({
        ...st,
        visited: kind === 'visited' ? Array.from(new Set([...st.visited, code])) : st.visited.filter(x => x !== code),
        wish: kind === 'wish' ? Array.from(new Set([...st.wish, code])) : st.wish.filter(x => x !== code),
        visitedAt: kind === 'visited' ? { ...st.visitedAt, [code]: st.visitedAt?.[code] ?? Date.now() } : st.visitedAt,
      }));
    },
    async add(code, kind) { await supabaseBackend.places.mark(code, kind); },
    async remove(code, kind) {
      const id = await uid();
      ok(await client().from('places').delete().eq('user_id', id).eq('code', code).eq('kind', kind));
      setState(st => ({ ...st, [kind]: st[kind].filter(x => x !== code) }));
    },
    async saveTrip(code, trip) { await supabaseBackend.places.saveTripAt(code, 0, trip); },
    async saveTripAt(code, index, trip) {
      const id = await uid(); const c = client();
      const existing = index == null ? undefined : tripAt(code, index);
      const row = { user_id: id, code, month: trip.month || null, nights: trip.nights, rating: trip.rating, cities: trip.cities.slice(0, 8), notes: trip.notes.slice(0, 280) };
      if (existing?.id) ok(await c.from('trips').update(row).eq('id', existing.id));
      else ok(await c.from('trips').insert(row));
      await pullAll(); // server sorts trips and recalculates first_visit
      const list = getState().trips?.[code] ?? [];
      return Math.max(0, list.findIndex(x => x.month === (trip.month || '') && x.notes === trip.notes.slice(0, 280)));
    },
    async deleteTrip(code, index) {
      const t = tripAt(code, index);
      if (t?.id) ok(await client().from('trips').delete().eq('id', t.id));
      await pullAll();
    },
    async setLandmark(id, seen) {
      ok(await client().rpc('set_landmark', { p_id: id, p_seen: seen }));
      await pullAll();
    },
  },

  friends: {
    async add(handle) {
      const r = ok(await client().rpc('add_friend', { p_handle: handle })) as any;
      await pullAll();
      return { handle: r.handle, name: r.name, visited: Number(r.visited) };
    },
    async remove(handle) {
      const id = await uid(); const c = client();
      const them = ok(await c.from('profiles').select('id').eq('handle', handle).single()) as any;
      ok(await c.from('friendships').delete().or(`and(requester.eq.${id},addressee.eq.${them.id}),and(requester.eq.${them.id},addressee.eq.${id})`));
      setState(st => ({ ...st, friends: st.friends.filter(f => f.handle !== handle) }));
    },
  },

  games: {
    async create(kind, players, opts: GameOptions): Promise<GameInfo> {
      const opp = friendHandleByName(players[1]);
      if (!opp) throw new BackendError('Online games are played against friends. Pick a friend to challenge.');
      const g = ok(await client().rpc('create_game', { p_kind: kind, p_opponent: opp, p_rounds: opts.rounds, p_mode: opts.mode ?? 'outline', p_style: opts.style ?? 'choice' })) as any;
      return { id: g.id, kind: g.kind, rounds: g.rounds, turnSeconds: g.turnSeconds, players, mode: g.mode ?? undefined, style: g.style ?? undefined, maxGuesses: g.maxGuesses };
    },
    // Online, "player" is decided by the server from your login; the argument is ignored.
    async openTurn(gameId, round): Promise<RoundPrompt> {
      const r = ok(await client().rpc('open_turn', { p_game: gameId, p_round: round })) as any;
      return { ...r, outlineKey: r.outlineKey ?? undefined, flagCode: r.flagCode ?? undefined, capital: r.capital ?? undefined, cityName: r.cityName ?? undefined, landmark: r.landmark ?? undefined, choices: r.choices ?? undefined };
    },
    async guess(gameId, round, _p, code): Promise<GuessResult> {
      return ok(await client().rpc('guess', { p_game: gameId, p_round: round, p_code: code })) as GuessResult;
    },
    async pin(gameId, round, _p, pos): Promise<PinResult> {
      return ok(await client().rpc('drop_pin', { p_game: gameId, p_round: round, p_lat: pos?.lat ?? null, p_lon: pos?.lon ?? null })) as PinResult;
    },
    async forfeitTurn(gameId, round) { ok(await client().rpc('forfeit_turn', { p_game: gameId, p_round: round })); },
    async reveal(gameId, round): Promise<RoundReveal> {
      return ok(await client().rpc('reveal_round', { p_game: gameId, p_round: round })) as RoundReveal;
    },
    async scores(gameId): Promise<[number, number]> {
      const g = ok(await client().from('games').select('score0, score1, player0').eq('id', gameId).single()) as any;
      const me = await uid();
      return g.player0 === me ? [g.score0, g.score1] : [g.score1, g.score0]; // always [you, them]
    },
  },

  feed: {
    list: loadFeed,
    async post(text) {
      const r = ok(await client().rpc('post_feed', { p_body: text })) as any;
      const post = (await loadFeed()).find(p => p.id === r.id)!;
      return { post, filtered: r.filtered };
    },
    async like(id) {
      const me = await uid(); const c = client();
      const has = ok(await c.from('feed_likes').select('post_id').eq('post_id', id).eq('user_id', me)) as any[];
      if (has.length) ok(await c.from('feed_likes').delete().eq('post_id', id).eq('user_id', me));
      else ok(await c.from('feed_likes').insert({ post_id: id, user_id: me }));
    },
    async comment(id, text) { return ok(await client().rpc('comment_feed', { p_post: id, p_body: text })) as any; },
    async remove(id) { ok(await client().from('feed_posts').delete().eq('id', id)); },
    async removeComment(_postId, commentId) { ok(await client().from('feed_comments').delete().eq('id', commentId)); },
    async report(postId, reason, commentId) { ok(await client().rpc('report_content', { p_post: postId, p_reason: reason, p_comment: commentId ?? null })); },
    async block(handle) {
      const me = await uid(); const c = client();
      const them = ok(await c.from('profiles').select('id').eq('handle', handle).single()) as any;
      ok(await c.from('blocks').upsert({ blocker: me, blocked: them.id }));
    },
    async unblock(handle) {
      const me = await uid(); const c = client();
      const them = ok(await c.from('profiles').select('id').eq('handle', handle).single()) as any;
      ok(await c.from('blocks').delete().eq('blocker', me).eq('blocked', them.id));
    },
    async blocked() {
      const me = await uid();
      const rows = ok(await client().from('blocks').select('profiles:blocked(handle, first_name)').eq('blocker', me)) as any[];
      return rows.map(r => ({ handle: r.profiles?.handle, first: r.profiles?.first_name })).filter(r => r.handle);
    },
  },
};

/** Call once at app start: restores a saved session (incl. after Apple/Google sign-in). */
export async function restoreSession() {
  try {
    const { data } = await client().auth.getSession();
    if (data.session) await pullAll();
  } catch { /* offline or not configured: stay on the login screen */ }
}

/** Save profile edits (name/color/bio/home/pinned badges/settings/theme) to the server. */
export async function saveProfile() {
  const s = getState(); const id = await uid();
  ok(await client().from('profiles').update({
    color: s.profile.color, home: s.profile.home, bio: s.profile.bio.slice(0, 120), pinned_badges: s.profile.pinned,
    settings: s.settings, theme: s.theme,
  }).eq('id', id));
}

/** Upload a profile photo (Storage bucket "avatars"); returns its public URL. */
export async function uploadAvatar(dataUrl: string) {
  const id = await uid(); const c = client();
  const blob = await (await fetch(dataUrl)).blob();
  const path = `${id}/avatar.jpg`;
  ok(await c.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' }));
  const url = c.storage.from('avatars').getPublicUrl(path).data.publicUrl + `?v=${Date.now()}`;
  ok(await c.from('profiles').update({ avatar_url: url }).eq('id', id));
  return url;
}

/** Live "your turn" updates: calls back when your opponent finishes a turn in this game. */
export function watchGame(gameId: string, onChange: () => void) {
  const ch = client().channel(`game-${gameId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'game_turns', filter: `game_id=eq.${gameId}` }, onChange)
    .subscribe();
  return () => { void client().removeChannel(ch); };
}
