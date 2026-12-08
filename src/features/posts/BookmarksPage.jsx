// /bookmarks: your bookmarked posts, newest bookmark first. Bookmarks are private, so this is only ever your own.
// Unbookmarking here flips the icon at once, then the list refetches (useEngagement invalidates ['bookmarks']) and the
// post drops out.
import { Navigate } from 'react-router';
import { useMe } from '../auth/useMe.js';
import { listBookmarks } from '../../api/engagement.js';
import Feed from '../timeline/Feed.jsx';

export default function BookmarksPage() {
  const { data: me, isPending } = useMe();
  if (isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (!me) return <Navigate to="/login" replace />;

  return (
    <>
      <h1 className="text-xl font-bold tracking-tight">Bookmarks</h1>
      <Feed queryKey={['bookmarks']} fetchPage={listBookmarks} emptyText="No bookmarks yet." />
    </>
  );
}
