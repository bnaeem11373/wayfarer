import { lazy, Suspense, useState } from 'react';
import { useStore, themeOf } from '../lib/store';
import { Seg } from './PlacesView';

const FriendsView = lazy(() => import('./FriendsView').then(m => ({ default: m.FriendsView })));
const FeedView = lazy(() => import('./FeedView').then(m => ({ default: m.FeedView })));

/** Social = Friends (leaderboard, games, add) + the world Feed, under one tab. */
export function SocialView() {
  const s = useStore(); const t = themeOf(s.theme);
  const [sec, setSec] = useState<'friends' | 'feed'>('friends');
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ padding: '0 16px' }}>
        <Seg<'friends' | 'feed'> t={t} value={sec} onChange={setSec} items={[['friends', 'Friends & games'], ['feed', 'World feed']]} />
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        <Suspense fallback={<div style={{ flex: 1, display: 'grid', placeItems: 'center', color: t.muted, fontSize: 14 }}>Loading…</div>}>
          {sec === 'friends' ? <FriendsView /> : <FeedView />}
        </Suspense>
      </div>
    </div>
  );
}
