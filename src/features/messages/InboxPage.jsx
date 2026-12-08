// /messages: your conversations, most recent activity first, each with the last message and an unread count. Polled
// every 30 s until real-time exists.
import { Link } from 'react-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { listConversations } from '../../api/messages.js';
import RequireLogin from '../auth/RequireLogin.jsx';
import LoadMore from '../../components/LoadMore.jsx';
import { errorMessage, formatTime } from '../../lib/format.js';
import { conversationTitle, senderName } from './names.js';

export default function InboxPage() {
  return <RequireLogin>{(me) => <Inbox me={me} />}</RequireLogin>;
}

function Inbox({ me }) {
  const inbox = useInfiniteQuery({
    queryKey: ['conversations', 'inbox'],
    queryFn: ({ pageParam }) => listConversations(pageParam),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const items = inbox.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight">Messages</h1>
        <Button asChild>
          <Link to="/messages/new">New message</Link>
        </Button>
      </div>
      {inbox.isPending && <p className="text-muted-foreground">Loading…</p>}
      {inbox.isError && <p className="text-destructive">{errorMessage(inbox.error)}</p>}
      {inbox.isSuccess && items.length === 0 && (
        <p className="text-muted-foreground">No conversations yet. Start one, or message someone from their profile.</p>
      )}
      {items.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl ring-1 ring-foreground/10">
          {items.map((item) => (
            <InboxRow key={item.conversationId} item={item} me={me} />
          ))}
        </ul>
      )}
      <LoadMore query={inbox} />
    </>
  );
}

// One conversation: title, time of last activity, a one-line preview, and the unread count. Unread conversations are
// bold, no color.
function InboxRow({ item, me }) {
  const unread = item.unreadCount > 0;
  const last = item.lastMessage;
  let preview = 'No messages yet';
  if (last) {
    const text = last.deleted ? 'This message was deleted' : last.content;
    // Name the sender for your own messages and in groups; in a direct chat the other person is obvious.
    const showSender = item.kind === 'group' || last.sender?.userId === me.userId;
    preview = showSender ? `${senderName(last.sender, me)}: ${text}` : text;
  }

  return (
    <li>
      <Link
        to={`/messages/${item.conversationId}`}
        className="flex flex-col gap-0.5 bg-card px-4 py-3 text-foreground no-underline transition-colors hover:bg-accent/60"
      >
        <div className="flex items-baseline gap-2">
          {item.kind === 'group' && <Users className="size-4 shrink-0 self-center" aria-label="Group" />}
          <span className={cn('min-w-0 flex-1 truncate', unread ? 'font-bold' : 'font-medium')}>
            {conversationTitle(item, me)}
          </span>
          <time dateTime={item.lastActivityAt} className="shrink-0 text-xs text-muted-foreground">
            {formatTime(item.lastActivityAt)}
          </time>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-sm',
              unread ? 'text-foreground' : 'text-muted-foreground',
              last?.deleted && 'italic',
            )}
          >
            {preview}
          </span>
          {unread && (
            <Badge className="tabular-nums" aria-label={`${item.unreadCount} unread`}>
              {item.unreadCount > 99 ? '99+' : item.unreadCount}
            </Badge>
          )}
        </div>
      </Link>
    </li>
  );
}
