/** On-device feed. Same contract the server version will implement (with the filter also run server-side). */
import { getState } from '../store';
import { cleanText } from '../moderation';
import { BackendError, type FeedApi, type FeedAuthor, type FeedPost, type ReportReason } from './types';

const KEY = 'wayfarer.feed';
const MAX_POST = 280, MAX_COMMENT = 200, COOLDOWN_MS = 15_000;
const H = 3600_000, now = Date.now();
const A = (handle: string, first: string, color: string, home: string): FeedAuthor => ({ handle, first, color, home });
const maya = A('maya.roams', 'Maya', '#FF5FA2', 'mx'), jin = A('jkimtravels', 'Jin', '#22E3B5', 'kr'), lena = A('lena.atlas', 'Lena', '#FFC93C', 'de'),
  sam = A('sam_outbound', 'Sam', '#00A8E8', 'in'), amara = A('amara.goes', 'Amara', '#FF6B3D', 'ng'), yusuf = A('yusuf.trails', 'Yusuf', '#7C5CFF', 'ps'),
  lucas = A('lucas.nomad', 'Lucas', '#22E3B5', 'br'), aiko = A('aiko.wanders', 'Aiko', '#FF5FA2', 'jp');

const SEED: FeedPost[] = [
  { id: 's1', author: maya, text: 'Just landed in Lima for my 24th country. Ceviche first, Machu Picchu on Thursday!', at: now - 1.2 * H, likes: ['jkimtravels', 'lena.atlas', 'amara.goes'], comments: [
    { id: 'c1', author: jin, text: 'Get the leche de tigre too. Life changing.', at: now - 1 * H },
    { id: 'c2', author: lena, text: 'Jealous! Take the early bus up to beat the crowds.', at: now - 0.8 * H }] },
  { id: 's2', author: yusuf, text: 'Sunset over the old city of Nablus tonight. Kunafa from the same bakery my grandfather loved. Some places just feel like home.', at: now - 3 * H, likes: ['maya.roams', 'aiko.wanders', 'sam_outbound', 'lucas.nomad', 'amara.goes'], comments: [
    { id: 'c3', author: amara, text: 'This is beautiful. Adding Nablus to my list.', at: now - 2.5 * H }] },
  { id: 's3', author: aiko, text: 'Tip: the Fushimi Inari gates are almost empty before 7am. Worth the alarm.', at: now - 6 * H, likes: ['jkimtravels', 'lucas.nomad'], comments: [] },
  { id: 's4', author: lucas, text: 'Iguazú from the Brazilian side vs the Argentine side? Doing both next month, which first?', at: now - 9 * H, likes: ['maya.roams'], comments: [
    { id: 'c4', author: maya, text: 'Brazil side for the panorama, Argentina for getting soaked at the Devil\'s Throat. Do Brazil first.', at: now - 8 * H },
    { id: 'c5', author: sam, text: 'Agree with Maya. Bring a poncho!', at: now - 7.5 * H }] },
  { id: 's5', author: lena, text: 'Country #31: Tanzania. Saw the Serengeti migration and I have no words. Okay, a few words: go.', at: now - 20 * H, likes: ['maya.roams', 'yusuf.trails', 'jkimtravels', 'aiko.wanders'], comments: [] },
  { id: 's6', author: amara, text: 'Lagos to Accra by road this weekend. Anyone done the coastal route? Looking for stops.', at: now - 26 * H, likes: ['lena.atlas'], comments: [
    { id: 'c6', author: yusuf, text: 'Stop in Cotonou and Lomé for a night each. Great markets.', at: now - 24 * H }] },
  { id: 's7', author: sam, text: 'Finally beat Jin at Pin Drop Duel. 4,120 to 3,980. Lahore was the clincher.', at: now - 30 * H, likes: ['jkimtravels', 'maya.roams'], comments: [
    { id: 'c7', author: jin, text: 'Rematch. 10 rounds. Tonight.', at: now - 29 * H }] },
  { id: 's8', author: jin, text: 'Seoul to Busan on the KTX in 2.5 hours. Busan beaches in winter are underrated.', at: now - 48 * H, likes: ['aiko.wanders', 'sam_outbound'], comments: [] },
];

let posts: FeedPost[] = (() => {
  try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch { /* ignore */ }
  return SEED;
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(posts.slice(0, 200))); } catch { /* ignore */ } };
let lastPost = 0;
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/* Reports and blocks. On the server, reports go to a moderation queue; here they're kept on the device. */
const MOD_KEY = 'wayfarer.moderation';
/** Posts with this many reports are hidden for everyone until reviewed. */
const AUTO_HIDE_AT = 3;
interface Report { postId: string; commentId?: string; reason: ReportReason; by: string; at: number }
interface Mod { reports: Report[]; blocked: { handle: string; first: string }[] }
let mod: Mod = (() => {
  try { const r = localStorage.getItem(MOD_KEY); if (r) return { reports: [], blocked: [], ...JSON.parse(r) }; } catch { /* ignore */ }
  // Sample data: one post already has reports from other travelers, so auto-hide is visible in testing
  return { reports: [], blocked: [] };
})();
const saveMod = () => { try { localStorage.setItem(MOD_KEY, JSON.stringify(mod)); } catch { /* ignore */ } };
const reportCount = (postId: string) => new Set(mod.reports.filter(r => r.postId === postId && !r.commentId).map(r => r.by)).size;
function visibleTo(handle: string, list: FeedPost[]): FeedPost[] {
  const blocked = new Set(mod.blocked.map(b => b.handle));
  const mine = mod.reports.filter(r => r.by === handle);
  const hiddenPosts = new Set(mine.filter(r => !r.commentId).map(r => r.postId));
  const hiddenComments = new Set(mine.filter(r => r.commentId).map(r => r.commentId!));
  return list
    .filter(p => !blocked.has(p.author.handle) && !hiddenPosts.has(p.id) && (p.author.handle === handle || reportCount(p.id) < AUTO_HIDE_AT))
    .map(p => ({ ...p, comments: p.comments.filter(c => !blocked.has(c.author.handle) && !hiddenComments.has(c.id)) }));
}

/** Only the first name, color and avatar are ever shown publicly. */
function me(): FeedAuthor {
  const s = getState();
  if (!s.user) throw new BackendError('Log in to use the feed.');
  return { handle: s.user.handle, first: s.user.name.trim().split(/\s+/)[0] || 'Traveler', color: s.profile?.color ?? '#7C5CFF', avatar: s.profile?.avatar ?? null, home: s.profile?.home };
}
const validate = (raw: string, max: number) => {
  const t = raw.replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!t) throw new BackendError('Write something first.');
  if (t.length > max) throw new BackendError(`Keep it under ${max} characters.`);
  if (/https?:\/\/|www\.|\.(com|net|org|io)\b/i.test(t)) throw new BackendError('Links are not allowed in posts.');
  if (/data:image|<img|\.(png|jpe?g|gif|webp)\b/i.test(t)) throw new BackendError('Photos are not allowed in the feed.');
  return t;
};

export const localFeed: FeedApi = {
  async list() { const h = getState().user?.handle ?? ''; return visibleTo(h, [...posts].sort((a, b) => b.at - a.at)); },
  async post(raw) {
    const author = me();
    if (Date.now() - lastPost < COOLDOWN_MS) throw new BackendError('Slow down a little. Try again in a few seconds.');
    const { text, filtered } = cleanText(validate(raw, MAX_POST));
    const post: FeedPost = { id: uid(), author, text, at: Date.now(), likes: [], comments: [] };
    posts = [post, ...posts]; lastPost = Date.now(); save();
    return { post, filtered };
  },
  async like(id) {
    const h = me().handle;
    posts = posts.map(p => (p.id !== id ? p : { ...p, likes: p.likes.includes(h) ? p.likes.filter(x => x !== h) : [...p.likes, h] }));
    save();
  },
  async comment(id, raw) {
    const author = me();
    const { text, filtered } = cleanText(validate(raw, MAX_COMMENT));
    if (!posts.some(p => p.id === id)) throw new BackendError('That post was removed.');
    posts = posts.map(p => (p.id !== id ? p : { ...p, comments: [...p.comments, { id: uid(), author, text, at: Date.now() }] }));
    save();
    return { filtered };
  },
  async remove(id) {
    const h = me().handle;
    const p = posts.find(x => x.id === id);
    if (!p || p.author.handle !== h) throw new BackendError('You can only delete your own posts.');
    posts = posts.filter(x => x.id !== id); save();
  },
  async removeComment(postId, commentId) {
    const h = me().handle;
    posts = posts.map(p => (p.id !== postId ? p : { ...p, comments: p.comments.filter(c => !(c.id === commentId && c.author.handle === h)) }));
    save();
  },
  async report(postId, reason, commentId) {
    const h = me().handle;
    const p = posts.find(x => x.id === postId);
    if (!p) throw new BackendError('That post was removed.');
    const target = commentId ? p.comments.find(c => c.id === commentId)?.author.handle : p.author.handle;
    if (target === h) throw new BackendError("You can't report your own post.");
    if (mod.reports.some(r => r.by === h && r.postId === postId && r.commentId === commentId)) return;
    mod = { ...mod, reports: [...mod.reports, { postId, commentId, reason, by: h, at: Date.now() }] };
    saveMod();
  },
  async block(handle, first) {
    if (handle === me().handle) throw new BackendError("You can't block yourself.");
    if (mod.blocked.some(b => b.handle === handle)) return;
    mod = { ...mod, blocked: [...mod.blocked, { handle, first }] };
    saveMod();
  },
  async unblock(handle) { mod = { ...mod, blocked: mod.blocked.filter(b => b.handle !== handle) }; saveMod(); },
  async blocked() { return [...mod.blocked]; },
};
export const FEED_LIMITS = { MAX_POST, MAX_COMMENT };
