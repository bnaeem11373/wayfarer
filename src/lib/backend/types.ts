/**
 * Backend contract. Every screen talks to the app's data ONLY through this interface.
 * Today it is served by LocalBackend (on-device). Later, SupabaseBackend implements the
 * same methods against the server, and no screen code has to change.
 */
export interface User { id: string; name: string; email: string; handle: string }
export interface FriendRow { handle: string; name: string; visited: number }
export type ListKind = 'visited' | 'wish';

export interface AuthApi {
  signUp(name: string, email: string, password: string): Promise<User>;
  signIn(email: string, password: string): Promise<User>;
  signInGuest(): Promise<User>;
  signInProvider(p: 'apple' | 'google'): Promise<User>;
  signOut(): Promise<void>;
  /** Permanently delete the account and all of its data (required by Apple and Google). */
  deleteAccount(): Promise<void>;
}
export interface PlacesApi {
  mark(code: string, kind: ListKind | 'none'): Promise<void>;
  add(code: string, kind: ListKind): Promise<void>;
  remove(code: string, kind: ListKind): Promise<void>;
  saveTrip(code: string, trip: import('../store').Trip): Promise<void>;
  /** Save a trip at an index; index omitted = add a new trip. */
  saveTripAt(code: string, index: number | null, trip: import('../store').Trip): Promise<number>;
  deleteTrip(code: string, index: number): Promise<void>;
  /** Mark a landmark seen or unseen. Seeing one also marks its country traveled. */
  setLandmark(id: string, seen: boolean): Promise<void>;
}
export interface FriendsApi {
  add(handle: string): Promise<FriendRow>;
  remove(handle: string): Promise<void>;
}

/* ---------- Games: the server owns questions, answers, time and scores ---------- */
export type GameKind = 'mystery' | 'pin';
export type MysteryMode = 'outline' | 'flag' | 'capital' | 'landmark';
export type AnswerStyle = 'choice' | 'type';
export interface GameOptions { rounds: 5 | 10; mode?: MysteryMode; style?: AnswerStyle }
export interface GameInfo { id: string; kind: GameKind; rounds: number; turnSeconds: number; players: [string, string]; mode?: MysteryMode; style?: AnswerStyle; maxGuesses: number }
/** What a player is allowed to see for a round. Never says which choice is right. */
export interface RoundPrompt {
  round: number; openedAt: number; deadline: number;
  outlineKey?: string; flagCode?: string; capital?: string; cityName?: string;
  landmark?: { name: string; kind: 'built' | 'nature' | 'ancient'; region: string };
  choices?: { code: string; name: string }[];
}
export interface GuessResult { correct: boolean; km: number; deg: number; dirLabel: string; points: number; done: boolean; hints: string[] }
export interface PinResult { km: number | null; points: number }
export interface RoundReveal {
  answerName: string; answerCountry?: string; lat?: number; lon?: number;
  players: { solved?: boolean; guesses?: number; km?: number | null; pin?: { lat: number; lon: number } | null; points: number; forfeited?: boolean; pick?: string }[];
}
export interface GamesApi {
  create(kind: GameKind, players: [string, string], opts: GameOptions): Promise<GameInfo>;
  /** Opens the turn on the server and starts its clock. */
  openTurn(gameId: string, round: number, player: 0 | 1): Promise<RoundPrompt>;
  guess(gameId: string, round: number, player: 0 | 1, code: string): Promise<GuessResult>;
  pin(gameId: string, round: number, player: 0 | 1, pos: { lat: number; lon: number } | null): Promise<PinResult>;
  /** Closes a turn with 0 points and no answer (timer ran out or player left the app). */
  forfeitTurn(gameId: string, round: number, player: 0 | 1): Promise<void>;
  /** Only works after both players finished the round. */
  reveal(gameId: string, round: number): Promise<RoundReveal>;
  scores(gameId: string): Promise<[number, number]>;
}

export interface Backend { name: string; auth: AuthApi; places: PlacesApi; friends: FriendsApi; games: GamesApi; feed: FeedApi }

/* ---------- Feed: text-only public posts ---------- */
export interface FeedAuthor { handle: string; first: string; color: string; avatar?: string | null; home?: string }
export interface FeedComment { id: string; author: FeedAuthor; text: string; at: number }
export interface FeedPost { id: string; author: FeedAuthor; text: string; at: number; likes: string[]; comments: FeedComment[] }
export interface FeedApi {
  list(): Promise<FeedPost[]>;
  /** Text is filtered for bad words; returns the post and how many words were filtered. */
  post(text: string): Promise<{ post: FeedPost; filtered: number }>;
  like(id: string): Promise<void>;
  comment(id: string, text: string): Promise<{ filtered: number }>;
  remove(id: string): Promise<void>;
  removeComment(postId: string, commentId: string): Promise<void>;
  /** Report a post (or one comment on it). Reported items are hidden for the reporter right away. */
  report(postId: string, reason: ReportReason, commentId?: string): Promise<void>;
  block(handle: string, first: string): Promise<void>;
  unblock(handle: string): Promise<void>;
  blocked(): Promise<{ handle: string; first: string }[]>;
}
export type ReportReason = 'spam' | 'harassment' | 'hate' | 'inappropriate' | 'other';
export const REPORT_REASONS: [ReportReason, string][] = [
  ['spam', 'Spam or scam'], ['harassment', 'Harassment or bullying'], ['hate', 'Hate speech'], ['inappropriate', 'Inappropriate content'], ['other', 'Something else'],
];

export class BackendError extends Error { constructor(msg: string) { super(msg); this.name = 'BackendError'; } }
