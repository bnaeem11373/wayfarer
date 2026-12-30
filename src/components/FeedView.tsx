import { useEffect, useState } from 'react';
import { useStore, themeOf, countryName, SERIF, type Theme } from '../lib/store';
import { api, errMsg, REPORT_REASONS, type FeedAuthor, type FeedPost, type ReportReason } from '../lib/backend';
import { FEED_LIMITS } from '../lib/backend/localFeed';
import { feedback } from '../lib/feedback';

const PAGE = 3;

/** Bottom-sheet menu: Report (with reasons) or Block. */
export function SafetySheet({ t, author, onClose, onReport, onBlock, what = 'post' }: {
  t: Theme; author: FeedAuthor; what?: 'post' | 'comment';
  onClose: () => void; onReport: (r: ReportReason) => Promise<void>; onBlock: () => Promise<void>;
}) {
  const [step, setStep] = useState<'menu' | 'reasons' | 'block' | 'done'>('menu');
  const [doneText, setDoneText] = useState('');
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<void>, msg: string) => {
    try { await fn(); setDoneText(msg); setStep('done'); feedback('success'); } catch (e) { setErr(errMsg(e)); feedback('wrong'); }
  };
  const row = (label: string, onClick: () => void, danger = false, sub?: string) => (
    <button onClick={onClick} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '12px 14px', border: 0, borderTop: `1px solid ${t.line}`, background: 'transparent', color: danger ? t.danger : t.ink, fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
      {label}{sub && <span style={{ display: 'block', fontSize: 12, fontWeight: 400, color: t.muted, marginTop: 2 }}>{sub}</span>}
    </button>
  );
  return (
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 45, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'flex-end' }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label={`Options for ${author.first}'s ${what}`} style={{ width: '100%', background: t.surface, borderRadius: '20px 20px 0 0', paddingBottom: 12, border: `1px solid ${t.line}` }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: t.line, margin: '8px auto 6px' }} />
        {step === 'menu' && <>
          <div style={{ padding: '4px 14px 10px', fontSize: 13, color: t.muted }}>{author.first}'s {what}</div>
          {row(`Report ${what}`, () => setStep('reasons'), false, `Hide it and send it for review`)}
          {row(`Block ${author.first}`, () => setStep('block'), true, `You won't see their posts or comments`)}
          {row('Cancel', onClose)}
        </>}
        {step === 'reasons' && <>
          <div style={{ padding: '4px 14px 10px', fontSize: 15, fontWeight: 700, color: t.ink }}>Why are you reporting this?</div>
          {REPORT_REASONS.map(([r, l]) => <span key={r}>{row(l, () => { void run(() => onReport(r), `Thanks. This ${what} is hidden for you and was sent for review.`); })}</span>)}
          {row('Back', () => setStep('menu'))}
        </>}
        {step === 'block' && <>
          <div style={{ padding: '4px 14px 10px' }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: t.ink }}>Block {author.first}?</div>
            <div style={{ fontSize: 13, color: t.muted, marginTop: 4, lineHeight: 1.4 }}>Their posts and comments will be hidden from your feed. They won't be told. You can unblock them in Settings.</div>
          </div>
          {row(`Block ${author.first}`, () => { void run(onBlock, `${author.first} is blocked.`); }, true)}
          {row('Back', () => setStep('menu'))}
        </>}
        {step === 'done' && <>
          <div style={{ padding: '10px 14px 14px', fontSize: 14, color: t.ink, lineHeight: 1.4 }}>{doneText}</div>
          {row('Done', onClose)}
        </>}
        {err && <div style={{ padding: '6px 14px', fontSize: 12, color: t.danger }}>{err}</div>}
      </div>
    </div>
  );
}
const Dots = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
);
const ago = (ts: number) => {
  const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h`;
  const d = Math.round(h / 24); if (d < 7) return `${d}d`;
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(ts));
};

const Face = ({ a, size = 34 }: { a: FeedAuthor; size?: number }) => a.avatar
  ? <img src={a.avatar} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, border: `2px solid ${a.color}` }} />
  : <span aria-hidden style={{ width: size, height: size, borderRadius: '50%', background: a.color, color: '#0B1026', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: size * 0.42, flexShrink: 0 }}>{a.first[0]?.toUpperCase()}</span>;

const Heart = ({ on, c }: { on: boolean; c: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.3 7.4 4 4 7.4 4c2 0 3.6 1.1 4.6 2.6C13 5.1 14.6 4 16.6 4 20 4 22.7 7.4 21.3 11.1 19.5 15.9 12 20.5 12 20.5z" fill={on ? c : 'none'} stroke={on ? c : 'currentColor'} strokeWidth="1.8" strokeLinejoin="round" /></svg>
);
const Bubble = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
);

export function FeedView() {
  const s = useStore(); const t = themeOf(s.theme);
  const myHandle = s.user?.handle ?? '';
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [compose, setCompose] = useState(false);
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [scope, setScope] = useState<'everyone' | 'friends'>('everyone');
  const [menu, setMenu] = useState<FeedPost | null>(null);
  const friendHandles = new Set([...s.friends.map(f => f.handle), myHandle]);

  const refresh = async () => { try { setPosts(await api.feed.list()); } catch (e) { setNote({ ok: false, text: errMsg(e) }); } finally { setLoading(false); } };
  useEffect(() => { void refresh(); }, []);
  // If the open post disappears (reported, or its author blocked), go back to the list
  useEffect(() => { if (open && !loading && !posts.some(x => x.id === open)) setOpen(null); }, [posts, open, loading]);
  const flash = (ok: boolean, text: string) => { setNote({ ok, text }); setTimeout(() => setNote(null), 3500); };

  const submit = async () => {
    try {
      const { filtered } = await api.feed.post(draft);
      setDraft(''); setCompose(false); setPage(0); await refresh(); feedback('success');
      flash(true, filtered ? `Posted. ${filtered} word${filtered > 1 ? 's were' : ' was'} filtered.` : 'Posted to the feed.');
    } catch (e) { feedback('wrong'); flash(false, errMsg(e)); }
  };
  const like = async (id: string) => { feedback('tap'); await api.feed.like(id); await refresh(); };

  const visible = scope === 'friends' ? posts.filter(x => friendHandles.has(x.author.handle)) : posts;
  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const p = Math.min(page, pages - 1);
  const shown = visible;
  const openPost = posts.find(x => x.id === open);

  if (openPost) return <PostDetail t={t} post={openPost} me={myHandle} onBack={() => setOpen(null)} onChange={refresh} />

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '0 16px 10px', position: 'relative' }}>
      {menu && <SafetySheet t={t} author={menu.author} onClose={() => { setMenu(null); void refresh(); }}
        onReport={r => api.feed.report(menu.id, r)} onBlock={() => api.feed.block(menu.author.handle, menu.author.first)} />}
      {compose ? (
        <div className="wf-glow" style={{ borderRadius: 16, padding: 12, background: t.surface, border: `1px solid ${t.accent}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted }}>
            What's your travel status?
            <textarea autoFocus value={draft} maxLength={FEED_LIMITS.MAX_POST} onChange={e => setDraft(e.target.value)} rows={3}
              style={{ resize: 'none', borderRadius: 10, border: `1px solid ${t.line}`, background: t.bg, color: t.ink, padding: 10, fontSize: 15, lineHeight: 1.4 }} />
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ flex: 1, fontSize: 11, color: t.muted }}>Text only · no photos or links · {draft.length}/{FEED_LIMITS.MAX_POST}</span>
            <button onClick={() => { setCompose(false); setDraft(''); }} style={{ height: 34, padding: '0 12px', borderRadius: 10, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
            <button onClick={() => { void submit(); }} disabled={!draft.trim()} style={{ height: 34, padding: '0 16px', borderRadius: 10, border: 0, background: t.accent, color: t.accentInk, fontWeight: 700, cursor: 'pointer', opacity: draft.trim() ? 1 : 0.5 }}>Post</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setCompose(true)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 16, border: `1px solid ${t.line}`, background: t.surface, cursor: 'text', textAlign: 'left' }}>
          <Face a={{ handle: myHandle, first: s.user?.name ?? 'You', color: s.profile.color, avatar: s.profile.avatar }} />
          <span style={{ flex: 1, fontSize: 14, color: t.muted }}>Share where you are or where you're headed…</span>
        </button>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div role="tablist" aria-label="Show posts from" style={{ display: 'flex', background: t.line, borderRadius: 10, padding: 2 }}>
          {([['everyone', 'Everyone'], ['friends', 'Friends']] as const).map(([v, l]) => (
            <button key={v} role="tab" aria-selected={scope === v} onClick={() => { setScope(v); setPage(0); feedback('tap'); }} style={{ border: 0, borderRadius: 8, padding: '5px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer', background: scope === v ? t.surface : 'transparent', color: t.ink }}>{l}</button>
          ))}
        </div>
        <span style={{ flex: 1, textAlign: 'right', fontSize: 12, color: note ? (note.ok ? t.visited : t.danger) : t.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {note?.text ?? (scope === 'friends' ? `${visible.length} from you and friends` : 'Travelers worldwide')}
        </span>
      </div>

      <div className="wf-scroll" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain', paddingBottom: 6 }}>
        {loading && <div style={{ color: t.muted, fontSize: 14, textAlign: 'center', marginTop: 20 }}>Loading the feed…</div>}
        {!loading && visible.length === 0 && <div style={{ color: t.muted, fontSize: 14, textAlign: 'center', marginTop: 20 }}>{scope === 'friends' ? 'No posts from friends yet. Add friends in the Friends tab, or post your own.' : 'No posts yet. Be the first.'}</div>}
        {shown.map(post => {
          const liked = post.likes.includes(myHandle);
          return (
            <div key={post.id} style={{ flexShrink: 0, borderRadius: 16, padding: 12, background: t.surface, border: `1px solid ${t.line}`, display: 'flex', flexDirection: 'column', gap: 6, overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Face a={post.author} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: t.ink, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {post.author.first}{post.author.handle === myHandle ? ' (you)' : ''}
                    {post.author.handle !== myHandle && friendHandles.has(post.author.handle) && <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, border: `1px solid ${t.visited}`, color: t.visited }}>Friend</span>}
                  </div>
                  <div style={{ fontSize: 11, color: t.muted }}>{post.author.home ? `${countryName(post.author.home)} · ` : ''}{ago(post.at)}</div>
                </div>
                {post.author.handle !== myHandle && (
                  <button onClick={() => setMenu(post)} aria-label={`Options for ${post.author.first}'s post`} style={{ border: 0, background: 'none', color: t.muted, cursor: 'pointer', padding: 6, borderRadius: 8 }}><Dots /></button>
                )}
              </div>
              <button onClick={() => setOpen(post.id)} style={{ flex: 1, minHeight: 0, border: 0, background: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', color: t.ink, fontSize: 14, lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical' as any }}>{post.text}</button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <button onClick={() => { void like(post.id); }} aria-pressed={liked} aria-label={liked ? 'Unlike' : 'Like'} style={{ display: 'flex', alignItems: 'center', gap: 5, border: 0, background: 'none', padding: 0, cursor: 'pointer', color: liked ? '#FF5FA2' : t.muted, fontSize: 13, fontWeight: 600 }}>
                  <Heart on={liked} c="#FF5FA2" />{post.likes.length}
                </button>
                <button onClick={() => setOpen(post.id)} aria-label="Comments" style={{ display: 'flex', alignItems: 'center', gap: 5, border: 0, background: 'none', padding: 0, cursor: 'pointer', color: t.muted, fontSize: 13, fontWeight: 600 }}>
                  <Bubble />{post.comments.length}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PostDetail({ t, post, me, onBack, onChange }: { t: Theme; post: FeedPost; me: string; onBack: () => void; onChange: () => Promise<void> }) {
  const [text, setText] = useState('');
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [cpage, setCpage] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [sheet, setSheet] = useState<{ author: FeedAuthor; commentId?: string } | null>(null);
  const liked = post.likes.includes(me);
  const C_PAGE = 3;
  const cpages = Math.max(1, Math.ceil(post.comments.length / C_PAGE));
  const cp = Math.min(cpage, cpages - 1);
  const comments = post.comments;
  void cp;

  const send = async () => {
    try {
      const { filtered } = await api.feed.comment(post.id, text);
      setText(''); await onChange(); feedback('success');
      setTimeout(() => { const el = document.querySelector('[data-comments]'); if (el) el.scrollTop = el.scrollHeight; }, 50);
      setNote(filtered ? { ok: true, text: `${filtered} word${filtered > 1 ? 's were' : ' was'} filtered.` } : null);
    } catch (e) { setNote({ ok: false, text: errMsg(e) }); feedback('wrong'); }
  };

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '0 16px 10px', position: 'relative' }}>
      {sheet && <SafetySheet t={t} author={sheet.author} what={sheet.commentId ? 'comment' : 'post'}
        onClose={() => { const wasPost = !sheet.commentId; setSheet(null); void onChange().then(() => { if (wasPost) onBack(); }); }}
        onReport={r => api.feed.report(post.id, r, sheet.commentId)} onBlock={() => api.feed.block(sheet.author.handle, sheet.author.first)} />}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button onClick={onBack} aria-label="Back to feed" style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <Face a={post.author} size={38} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: SERIF, fontWeight: 800, fontSize: 16, color: t.ink }}>{post.author.first}</div>
          <div style={{ fontSize: 11, color: t.muted }}>{post.author.home ? `${countryName(post.author.home)} · ` : ''}{ago(post.at)}</div>
        </div>
        {post.author.handle === me && (confirm
          ? <button onClick={() => { void api.feed.remove(post.id).then(onChange).then(onBack); }} style={{ height: 32, padding: '0 12px', borderRadius: 10, border: 0, background: t.danger, color: t.dark ? '#1A0505' : '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>Delete post</button>
          : <button onClick={() => setConfirm(true)} style={{ height: 32, padding: '0 12px', borderRadius: 10, border: `1px solid ${t.line}`, background: 'transparent', color: t.muted, cursor: 'pointer', fontSize: 13 }}>Delete</button>)}
        {post.author.handle !== me && (
          <button onClick={() => setSheet({ author: post.author })} aria-label={`Options for ${post.author.first}'s post`} style={{ border: 0, background: 'none', color: t.muted, cursor: 'pointer', padding: 6, borderRadius: 8 }}><Dots /></button>
        )}
      </div>
      <div style={{ borderRadius: 16, padding: 14, background: t.surface, border: `1px solid ${t.line}`, fontSize: 16, lineHeight: 1.45, color: t.ink, whiteSpace: 'pre-wrap' }}>{post.text}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <button onClick={() => { feedback('tap'); void api.feed.like(post.id).then(onChange); }} aria-pressed={liked} style={{ display: 'flex', alignItems: 'center', gap: 6, border: 0, background: 'none', padding: 0, cursor: 'pointer', color: liked ? '#FF5FA2' : t.muted, fontSize: 14, fontWeight: 600 }}>
          <Heart on={liked} c="#FF5FA2" />{post.likes.length} {post.likes.length === 1 ? 'like' : 'likes'}
        </button>
        <span style={{ fontSize: 14, color: t.muted }}>{post.comments.length} {post.comments.length === 1 ? 'comment' : 'comments'}</span>
      </div>
      <div data-comments className="wf-scroll" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8, borderTop: `1px solid ${t.line}`, paddingTop: 10, overflowY: 'auto', WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}>
        {post.comments.length === 0 && <div style={{ fontSize: 13, color: t.muted }}>No comments yet. Say something nice.</div>}
        {comments.map(c => (
          <div key={c.id} style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
            <Face a={c.author} size={28} />
            <div style={{ flex: 1, minWidth: 0, borderRadius: 12, padding: '8px 10px', background: t.surface }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: t.ink }}>{c.author.first}</span>
                <span style={{ fontSize: 11, color: t.muted, flex: 1 }}>{ago(c.at)}</span>
                {c.author.handle === me
                  ? <button onClick={() => { void api.feed.removeComment(post.id, c.id).then(onChange); }} aria-label="Delete comment" style={{ border: 0, background: 'none', color: t.muted, cursor: 'pointer', padding: 0, fontSize: 15 }}>×</button>
                  : <button onClick={() => setSheet({ author: c.author, commentId: c.id })} aria-label={`Options for ${c.author.first}'s comment`} style={{ border: 0, background: 'none', color: t.muted, cursor: 'pointer', padding: 0, display: 'grid' }}><Dots /></button>}
              </div>
              <div style={{ fontSize: 13, color: t.ink, lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', whiteSpace: 'pre-wrap' }}>{c.text}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ minHeight: 16, fontSize: 12, color: note ? (note.ok ? t.visited : t.danger) : t.muted }}>{note?.text ?? ''}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <label style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: t.muted }}>Add a comment
          <input value={text} maxLength={FEED_LIMITS.MAX_COMMENT} onChange={e => { setText(e.target.value); setNote(null); }} onKeyDown={e => { if (e.key === 'Enter' && text.trim()) void send(); }}
            style={{ height: 40, borderRadius: 10, border: `1px solid ${t.line}`, background: t.surface, color: t.ink, padding: '0 12px', fontSize: 14 }} />
        </label>
        <button onClick={() => { void send(); }} disabled={!text.trim()} style={{ alignSelf: 'flex-end', height: 40, padding: '0 16px', borderRadius: 10, border: 0, background: t.accent, color: t.accentInk, fontWeight: 700, cursor: 'pointer', opacity: text.trim() ? 1 : 0.5 }}>Send</button>
      </div>
    </div>
  );
}
const pg = (t: Theme, dis: boolean): React.CSSProperties => ({ width: 30, height: 30, borderRadius: 8, border: `1px solid ${t.line}`, background: 'transparent', color: t.ink, opacity: dis ? 0.4 : 1, cursor: 'pointer', fontSize: 18, lineHeight: 1 });
