// /notifications: likes, reposts, replies, quotes and follows aimed at you, newest first. Rows that were unread when
// the page loaded are highlighted. Once the first page has rendered, everything up to the newest item shown is marked
// read (not "now", so one that arrives meanwhile stays unread) and the nav badge refetches. The list itself keeps its
// highlights until it's next fetched, so you can see what was new on this visit.
import { useEffect, useRef } from 'react';
import { Link, Navigate } from 'react-router';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart, MessageCircle, Quote, Repeat2, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { listNotifications, markRead } from '../../api/notifications.js';
import { useMe } from '../auth/useMe.js';
import { UNREAD_COUNT_KEY } from './useUnreadCount.js';
import PostCard from '../posts/PostCard.jsx';
import LoadMore from '../../components/LoadMore.jsx';
import { errorMessage, formatTime } from '../../lib/format.js';

// What each type says, and its icon. For like/repost the post is yours; for reply/quote it's theirs.
const TYPES = {
  like: { Icon: Heart, text: 'liked your post' },
  repost: { Icon: Repeat2, text: 'reposted your post' },
  reply: { Icon: MessageCircle, text: 'replied' },
  quote: { Icon: Quote, text: 'quoted your post' },
  follow: { Icon: UserPlus, text: 'followed you' },
};

export default function NotificationsPage() {
  const { data: me, isPending } = useMe();
  if (isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (!me) return <Navigate to="/login" replace />;
  return <NotificationList />;
}

function NotificationList() {
  const queryClient = useQueryClient();
  const list = useInfiniteQuery({
    queryKey: ['notifications', 'list'],
    queryFn: ({ pageParam }) => listNotifications(pageParam),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const { mutate: markAsRead } = useMutation({
    mutationFn: markRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: UNREAD_COUNT_KEY }),
  });

  // Read state is one time per user, so if the newest item is read, so is everything older: nothing to do. The ref
  // stops a second call for the same item (StrictMode runs effects twice in development).
  const newest = list.data?.pages[0]?.items[0];
  const markedUpTo = useRef(null);
  useEffect(() => {
    if (!newest || newest.read || markedUpTo.current === newest.createdAt) return;
    markedUpTo.current = newest.createdAt;
    markAsRead(newest.createdAt);
  }, [newest, markAsRead]);

  if (list.isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (list.isError) return <p className="text-destructive">{errorMessage(list.error)}</p>;

  const items = list.data.pages.flatMap((page) => page.items);

  return (
    <>
      <h1 className="text-xl font-bold tracking-tight">Notifications</h1>
      {items.length === 0 ? (
        <p className="text-muted-foreground">No notifications yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <Notification key={item.notificationId} item={item} />
          ))}
        </ul>
      )}
      <LoadMore query={list} />
    </>
  );
}

// One row: "{actor} liked your post", the time, then the post (none for a follow). Unread rows get a darker
// background and a dot, no color.
function Notification({ item }) {
  const { Icon, text } = TYPES[item.type];
  return (
    <li
      className={cn(
        'rounded-xl p-4 ring-1 ring-foreground/10',
        item.read ? 'bg-card' : 'bg-accent/60 ring-foreground/20',
      )}
    >
      <div className="flex items-baseline gap-2">
        <Icon className="size-4 shrink-0 self-center" aria-hidden="true" />
        <p className="min-w-0 flex-1">
          <Link to={`/${item.actor.username}`} className="font-semibold no-underline hover:underline">
            {item.actor.displayName}
          </Link>{' '}
          <span className="text-muted-foreground">{text}</span>
        </p>
        <time dateTime={item.createdAt} className="shrink-0 text-sm text-muted-foreground">
          {formatTime(item.createdAt)}
        </time>
        {!item.read && (
          <span className="size-2 shrink-0 self-center rounded-full bg-foreground">
            <span className="sr-only">Unread</span>
          </span>
        )}
      </div>
      {item.post && <PostCard post={item.post} embedded />}
    </li>
  );
}
