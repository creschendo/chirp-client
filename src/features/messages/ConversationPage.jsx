// /messages/:conversationId: one conversation. History loads newest first from the API and shows oldest at the top,
// with "Load older" above it; the view sticks to the bottom as messages arrive. Polled every 5 s until real-time
// exists. Each time a newer message shows up it's marked read, which refreshes the inbox and the nav badge.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Settings, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  clearConversation,
  deleteMessage,
  getConversation,
  listMessages,
  markConversationRead,
  sendMessage,
} from '../../api/messages.js';
import RequireLogin from '../auth/RequireLogin.jsx';
import { errorMessage, formatTime } from '../../lib/format.js';
import { conversationTitle, senderName } from './names.js';
import GroupSettings from './GroupSettings.jsx';

const MAX_LENGTH = 1000;

export default function ConversationPage() {
  const { conversationId } = useParams();
  // Keyed, so switching conversations starts fresh (scroll position, settings panel, read tracking).
  return <RequireLogin>{(me) => <Conversation key={conversationId} id={conversationId} me={me} />}</RequireLogin>;
}

function Conversation({ id, me }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [showSettings, setShowSettings] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // After leaving a group or deleting a chat: forget this conversation's caches and go back to the inbox.
  function backToInbox() {
    queryClient.removeQueries({ queryKey: ['conversation', id] });
    queryClient.removeQueries({ queryKey: ['messages', id] });
    queryClient.invalidateQueries({ queryKey: ['conversations'] });
    navigate('/messages');
  }

  // "Delete conversation" on a direct chat: for you only (the other person keeps it), see api/messages.js.
  const remove = useMutation({ mutationFn: () => clearConversation(id), onSuccess: backToInbox });

  const conversation = useQuery({ queryKey: ['conversation', id], queryFn: () => getConversation(id) });
  const messages = useInfiniteQuery({
    queryKey: ['messages', id],
    queryFn: ({ pageParam }) => listMessages(id, pageParam),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: conversation.isSuccess,
    refetchInterval: 5_000,
    refetchOnWindowFocus: true,
  });

  // Mark read whenever a newer message appears (and once on open). Not for your own: sending already marks it read.
  const newest = messages.data?.pages[0]?.items[0];
  const { mutate: markRead } = useMutation({
    mutationFn: () => markConversationRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conversations'] }),
  });
  const markedId = useRef(null);
  useEffect(() => {
    if (!newest || markedId.current === newest.messageId) return;
    markedId.current = newest.messageId;
    if (newest.sender?.userId !== me.userId) markRead();
  }, [newest, me.userId, markRead]);

  if (conversation.isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (conversation.isError) {
    return (
      <p className={conversation.error.status === 404 ? 'text-muted-foreground' : 'text-destructive'}>
        {conversation.error.status === 404 ? 'Conversation not found.' : errorMessage(conversation.error)}{' '}
        <Link to="/messages">Back to messages</Link>
      </p>
    );
  }

  const chat = conversation.data;
  const isGroup = chat.kind === 'group';
  const otherName = chat.participants.find((user) => user.userId !== me.userId)?.displayName ?? 'The other person';

  return (
    <>
      <header className="flex items-center gap-2">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/messages" aria-label="Back to messages" title="Back to messages">
            <ArrowLeft aria-hidden="true" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold tracking-tight">{conversationTitle(chat, me)}</h1>
          <p className="truncate text-sm text-muted-foreground">
            {isGroup
              ? `${chat.participants.length} ${chat.participants.length === 1 ? 'member' : 'members'}`
              : chat.participants
                  .filter((user) => user.userId !== me.userId)
                  .map((user) => (
                    <Link key={user.userId} to={`/${user.username}`} className="text-muted-foreground">
                      @{user.username}
                    </Link>
                  ))}
          </p>
        </div>
        {isGroup && (
          <Button
            variant={showSettings ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="Group settings"
            aria-pressed={showSettings}
            title="Group settings"
            onClick={() => setShowSettings(!showSettings)}
          >
            <Settings aria-hidden="true" />
          </Button>
        )}
        {!isGroup && (
          <Button
            variant={confirmDelete ? 'secondary' : 'ghost'}
            size="icon"
            className="text-muted-foreground"
            aria-label="Delete conversation"
            aria-expanded={confirmDelete}
            title="Delete conversation"
            onClick={() => setConfirmDelete(!confirmDelete)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        )}
      </header>

      {isGroup && showSettings && <GroupSettings conversation={chat} me={me} onLeft={backToInbox} />}

      {!isGroup && confirmDelete && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl p-4 ring-1 ring-foreground/10">
          <p className="mr-auto text-sm">
            Delete this conversation for you? {otherName} still has the messages. It comes back if they message you.
          </p>
          <Button variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>
            Delete
          </Button>
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
          {remove.isError && <p className="w-full text-sm text-destructive">{errorMessage(remove.error)}</p>}
        </div>
      )}

      <section className="flex flex-col overflow-hidden rounded-xl ring-1 ring-foreground/10">
        <MessageList id={id} me={me} isGroup={isGroup} messages={messages} />
        <SendBox id={id} />
      </section>
    </>
  );
}

// The scrolling history. Sticks to the bottom when a newer message arrives; keeps your place when older ones load
// in above.
function MessageList({ id, me, isGroup, messages }) {
  const scroller = useRef(null);
  const heightBeforeOlder = useRef(null);
  const queryClient = useQueryClient();

  const remove = useMutation({
    mutationFn: (messageId) => deleteMessage(id, messageId),
    // Shown as deleted at once; restored if the server refuses.
    onMutate: async (messageId) => {
      await queryClient.cancelQueries({ queryKey: ['messages', id] });
      const previous = queryClient.getQueryData(['messages', id]);
      queryClient.setQueryData(['messages', id], (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                items: page.items.map((message) =>
                  message.messageId === messageId ? { ...message, deleted: true, content: null } : message,
                ),
              })),
            }
          : data,
      );
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) queryClient.setQueryData(['messages', id], context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['conversations'] }), // the inbox preview
  });

  // Oldest first for display; the pages come newest first.
  const items = (messages.data?.pages.flatMap((page) => page.items) ?? []).toReversed();
  const newestId = items.at(-1)?.messageId;
  const pageCount = messages.data?.pages.length ?? 0;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [newestId]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && heightBeforeOlder.current !== null) {
      el.scrollTop += el.scrollHeight - heightBeforeOlder.current;
      heightBeforeOlder.current = null;
    }
  }, [pageCount]);

  function loadOlder() {
    heightBeforeOlder.current = scroller.current?.scrollHeight ?? null;
    messages.fetchNextPage();
  }

  return (
    <div ref={scroller} className="flex h-[60vh] flex-col gap-1 overflow-y-auto p-4" aria-live="polite">
      {messages.hasNextPage && (
        <div className="flex justify-center pb-2">
          <Button variant="outline" size="sm" onClick={loadOlder} disabled={messages.isFetchingNextPage}>
            {messages.isFetchingNextPage ? 'Loading…' : 'Load older'}
          </Button>
        </div>
      )}
      {messages.isPending && <p className="text-muted-foreground">Loading…</p>}
      {messages.isError && <p className="text-destructive">{errorMessage(messages.error)}</p>}
      {messages.isSuccess && items.length === 0 && (
        <p className="m-auto text-sm text-muted-foreground">No messages yet. Say hello.</p>
      )}
      {items.map((message, index) => (
        <Message
          key={message.messageId}
          message={message}
          me={me}
          // In a group, name the sender above the first of a run of their messages.
          showSender={isGroup && items[index - 1]?.sender?.userId !== message.sender?.userId}
          onDelete={() => remove.mutate(message.messageId)}
        />
      ))}
      {remove.isError && <p className="text-sm text-destructive">{errorMessage(remove.error)}</p>}
    </div>
  );
}

// One message: yours on the right in solid black (white in dark mode), theirs on the left in grey. Your own have a
// delete button that appears on hover or keyboard focus.
function Message({ message, me, showSender, onDelete }) {
  const mine = message.sender?.userId === me.userId;
  return (
    <div className={cn('group flex flex-col', mine ? 'items-end' : 'items-start', showSender && 'mt-2')}>
      {showSender && !mine && (
        <span className="px-3 text-xs text-muted-foreground">{senderName(message.sender, me)}</span>
      )}
      <div className={cn('flex max-w-[80%] items-center gap-1', mine && 'flex-row-reverse')}>
        <p
          className={cn(
            'rounded-2xl px-3 py-2 break-words whitespace-pre-wrap',
            message.deleted
              ? 'border text-muted-foreground italic'
              : mine
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-foreground',
          )}
          title={formatTime(message.createdAt)}
        >
          {message.deleted ? 'This message was deleted' : message.content}
        </p>
        {mine && !message.deleted && (
          <Button
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
            aria-label="Delete message"
            title="Delete message"
            onClick={onDelete}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        )}
      </div>
      <time dateTime={message.createdAt} className="sr-only">
        {formatTime(message.createdAt)}
      </time>
    </div>
  );
}

// Enter sends, Shift+Enter adds a line. The sent message is added to the cache straight away (the server's reply is
// the real message), and the inbox refetches so this conversation moves to the top.
function SendBox({ id }) {
  const queryClient = useQueryClient();
  const [content, setContent] = useState('');
  const length = content.trim().length;

  const send = useMutation({
    mutationFn: () => sendMessage(id, content),
    onSuccess: (message) => {
      setContent('');
      queryClient.setQueryData(['messages', id], (data) => {
        if (!data || data.pages[0].items.some((item) => item.messageId === message.messageId)) return data;
        const [first, ...rest] = data.pages;
        return { ...data, pages: [{ ...first, items: [message, ...first.items] }, ...rest] };
      });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  const canSend = length > 0 && length <= MAX_LENGTH && !send.isPending;

  return (
    <form
      className="flex flex-col gap-2 border-t bg-muted/50 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) send.mutate();
      }}
    >
      <div className="flex items-end gap-2">
        <Textarea
          value={content}
          onChange={(event) => setContent(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              if (canSend) send.mutate();
            }
          }}
          placeholder="Message"
          aria-label="Message"
          rows={1}
          className="max-h-40 min-h-10 bg-background"
        />
        <Button type="submit" disabled={!canSend}>
          Send
        </Button>
      </div>
      {length > MAX_LENGTH * 0.9 && (
        <span className={cn('text-xs', length > MAX_LENGTH ? 'text-destructive' : 'text-muted-foreground')}>
          {length}/{MAX_LENGTH}
        </span>
      )}
      {send.isError && <p className="text-sm text-destructive">{errorMessage(send.error)}</p>}
    </form>
  );
}
