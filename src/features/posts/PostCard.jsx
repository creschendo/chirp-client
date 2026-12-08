// One post view. Deleted posts keep their place (threads and quotes still point at them) but show no content.
// A plain article styled like a shadcn Card rather than <Card>: posts nest (an embedded quote inside a post), and the
// embedded one is a smaller, flatter box.
// Timeline items can be reposts: the same post view plus repost: { repostId, user, repostedAt } (null for a plain
// post). A repost shows the original post as usual, under a "reposted" line naming who reposted it.
// The whole card is clickable and opens the post's page, like Twitter: a click on a link or button inside it (author,
// action bar, embedded quote) does that thing instead. Not a <Link> around everything, since links can't nest. The
// timestamp stays a real link, so keyboard and screen-reader users still have a way in.
import { Link, useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Repeat2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { deletePost } from '../../api/posts.js';
import { useMe } from '../auth/useMe.js';
import { formatTime, errorMessage } from '../../lib/format.js';
import ActionBar from './ActionBar.jsx';

// variant: 'card' (feeds), 'focus' (the post a page is about: stronger ring, larger text) or 'row' (a reply in a
// thread: no box of its own, the list around it draws the border and dividers). embedded overrides all three.
const BOXES = {
  card: 'rounded-xl bg-card p-4 text-card-foreground ring-1 ring-foreground/10',
  focus: 'rounded-xl bg-card p-5 text-card-foreground shadow-sm ring-1 ring-foreground/20',
  row: 'bg-card px-4 py-3 text-card-foreground',
};
const box = (embedded, variant) => (embedded ? 'mt-2 rounded-lg border p-3 text-sm' : BOXES[variant]);

// Hover highlight for a clickable card: a light grey wash (darker grey in dark mode, via the accent token).
const clickable = 'cursor-pointer transition-colors hover:bg-accent/60';

// linked: false for the post a page is about (its own page), which has nowhere to go.
export default function PostCard({ post, embedded = false, linked = true, variant = 'card' }) {
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const postPath = `/posts/${post.postId}`;

  function openPost(event) {
    // An embedded quote handles its own click; don't let it also open the outer post.
    event.stopPropagation();
    // Clicks on links and buttons inside the card do their own thing; selecting text shouldn't navigate either.
    if (event.target.closest('a, button, textarea, input')) return;
    if (window.getSelection()?.toString()) return;
    // Ctrl/Cmd-click opens a new tab, as it would on a link.
    if (event.ctrlKey || event.metaKey) {
      window.open(postPath, '_blank');
      return;
    }
    navigate(postPath);
  }
  const clickProps = linked ? { onClick: openPost } : {};

  const remove = useMutation({
    mutationFn: () => deletePost(post.postId),
    // Refetch anything that shows this post: its own page, replies lists, and feeds, likes and bookmarks (which hide
    // deleted posts).
    onSuccess: () =>
      queryClient.invalidateQueries({
        predicate: (q) => ['post', 'replies', 'timeline', 'likes', 'bookmarks'].includes(q.queryKey[0]),
      }),
  });

  if (post.deleted) {
    return (
      <article
        className={cn(box(embedded, variant), 'text-muted-foreground italic', linked && clickable)}
        {...clickProps}
      >
        <Link to={postPath} className="text-muted-foreground no-underline hover:underline">
          This post was deleted.
        </Link>
      </article>
    );
  }

  const isMine = me && me.userId === post.author.userId;

  return (
    <article className={cn(box(embedded, variant), linked && clickable)} {...clickProps}>
      {post.repost && !embedded && <RepostedBy repost={post.repost} me={me} />}
      <header className="flex items-baseline justify-between gap-2">
        <Link to={`/${post.author.username}`} className="truncate no-underline hover:underline">
          <span className="font-semibold">{post.author.displayName}</span>{' '}
          <span className="text-muted-foreground">@{post.author.username}</span>
        </Link>
        <Link to={postPath} className="shrink-0 text-sm text-muted-foreground no-underline hover:underline">
          {formatTime(post.createdAt)}
        </Link>
      </header>
      {/* A row is a direct reply listed under its parent, so "replying to" would only repeat that. */}
      {post.parentPostId && !embedded && variant !== 'row' && (
        <p className="text-sm text-muted-foreground">
          Replying to <Link to={`/posts/${post.parentPostId}`}>a post</Link>
        </p>
      )}
      <p className={cn('mt-2 break-words whitespace-pre-wrap', variant === 'focus' && !embedded && 'text-lg')}>
        {post.content}
      </p>
      {/* One level of quote is embedded; a quote inside it is only linked. */}
      {post.quotedPost && <PostCard post={post.quotedPost} embedded />}
      {embedded && post.quotedPostId && (
        <p className="mt-1 text-xs text-muted-foreground">
          Quoting <Link to={`/posts/${post.quotedPostId}`}>another post</Link>
        </p>
      )}
      {/* Counts and toggles on top-level posts only; an embedded quote has no engagement. */}
      {!embedded && post.engagement && (
        <ActionBar
          post={post}
          me={me}
          trailing={
            isMine && (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={() => remove.mutate()}
                disabled={remove.isPending}
              >
                Delete
              </Button>
            )
          }
        />
      )}
      {remove.isError && <p className="text-sm text-destructive">{errorMessage(remove.error)}</p>}
    </article>
  );
}

// "Bob reposted" (or "You reposted") above a reposted post, linking to the reposter's profile. The time on the post
// stays the original post's; the repost's own time only decides where the item sits in the feed.
function RepostedBy({ repost, me }) {
  const isMe = me && me.userId === repost.user.userId;
  return (
    <p className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground">
      <Repeat2 className="size-4" aria-hidden="true" />
      <Link to={`/${repost.user.username}`} className="font-medium text-muted-foreground no-underline hover:underline">
        {isMe ? 'You' : repost.user.displayName}
      </Link>{' '}
      reposted
    </p>
  );
}
