// One post view. Deleted posts keep their place (threads and quotes still point at them) but show no content.
// A plain article styled like a shadcn Card rather than <Card>: posts nest (an embedded quote inside a post), and the
// embedded one is a smaller, flatter box.
// Timeline items can be reposts: the same post view plus repost: { repostId, user, repostedAt } (null for a plain
// post). A repost shows the original post as usual, under a "reposted" line naming who reposted it.
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Repeat2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { deletePost } from '../../api/posts.js';
import { useMe } from '../auth/useMe.js';
import { formatTime, errorMessage } from '../../lib/format.js';

const box = (embedded) =>
  embedded
    ? 'mt-2 rounded-lg border p-3 text-sm'
    : 'rounded-xl bg-card p-4 text-card-foreground ring-1 ring-foreground/10';

export default function PostCard({ post, embedded = false }) {
  const { data: me } = useMe();
  const queryClient = useQueryClient();

  const remove = useMutation({
    mutationFn: () => deletePost(post.postId),
    // Refetch anything that shows this post: its own page, replies lists, and feeds (which hide deleted posts).
    onSuccess: () =>
      queryClient.invalidateQueries({ predicate: (q) => ['post', 'replies', 'timeline'].includes(q.queryKey[0]) }),
  });

  if (post.deleted) {
    return (
      <article className={cn(box(embedded), 'text-muted-foreground italic')}>
        <Link to={`/posts/${post.postId}`} className="text-muted-foreground no-underline hover:underline">
          This post was deleted.
        </Link>
      </article>
    );
  }

  const isMine = me && me.userId === post.author.userId;

  return (
    <article className={box(embedded)}>
      {post.repost && !embedded && <RepostedBy repost={post.repost} me={me} />}
      <header className="flex items-baseline justify-between gap-2">
        <Link to={`/${post.author.username}`} className="truncate no-underline hover:underline">
          <span className="font-semibold">{post.author.displayName}</span>{' '}
          <span className="text-muted-foreground">@{post.author.username}</span>
        </Link>
        <Link
          to={`/posts/${post.postId}`}
          className="shrink-0 text-sm text-muted-foreground no-underline hover:underline"
        >
          {formatTime(post.createdAt)}
        </Link>
      </header>
      {post.parentPostId && !embedded && (
        <p className="text-sm text-muted-foreground">
          Replying to <Link to={`/posts/${post.parentPostId}`}>a post</Link>
        </p>
      )}
      <p className="mt-2 break-words whitespace-pre-wrap">{post.content}</p>
      {/* One level of quote is embedded; a quote inside it is only linked. */}
      {post.quotedPost && <PostCard post={post.quotedPost} embedded />}
      {embedded && post.quotedPostId && (
        <p className="mt-1 text-xs text-muted-foreground">
          Quoting <Link to={`/posts/${post.quotedPostId}`}>another post</Link>
        </p>
      )}
      {isMine && !embedded && (
        <footer className="mt-2 flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive"
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            Delete
          </Button>
          {remove.isError && <span className="text-sm text-destructive">{errorMessage(remove.error)}</span>}
        </footer>
      )}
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
