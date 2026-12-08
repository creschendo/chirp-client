// A post, its direct replies (oldest first, paginated), and boxes to reply to or quote it.
// Three looks so they don't blur together: the post itself is a 'focus' card with larger text; below it one bordered
// thread box holds the reply box (a grey strip, no card) and the replies as divided rows.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { getPost, listReplies } from '../../api/posts.js';
import { useMe } from '../auth/useMe.js';
import { errorMessage } from '../../lib/format.js';
import PostCard from './PostCard.jsx';
import Composer from './Composer.jsx';
import LoadMore from '../../components/LoadMore.jsx';

export default function PostPage() {
  const { postId } = useParams();
  const { data: me } = useMe();
  const location = useLocation();
  const [quoting, setQuoting] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // The action bar's Quote button links here with state { quote: true }, opening the quote box. Re-checked on every
  // navigation: the page is reused when going from one post to another, and the box shouldn't stay open across them.
  useEffect(() => {
    setQuoting(location.state?.quote === true);
  }, [location.key, location.state]);

  const post = useQuery({ queryKey: ['post', postId], queryFn: () => getPost(postId) });
  const replies = useInfiniteQuery({
    queryKey: ['replies', postId],
    queryFn: ({ pageParam }) => listReplies(postId, pageParam),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  if (post.isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (post.isError) return <p className="text-destructive">{errorMessage(post.error)}</p>;

  const canInteract = me && !post.data.deleted;

  return (
    <>
      {/* The post this page is about: not clickable, there is nowhere further to go. */}
      <PostCard post={post.data} linked={false} variant="focus" />

      {canInteract && (
        <div>
          <Button variant="outline" size="sm" onClick={() => setQuoting(!quoting)}>
            {quoting ? 'Cancel quote' : 'Quote'}
          </Button>
        </div>
      )}
      {canInteract && quoting && (
        <Composer
          quotedPostId={postId}
          placeholder="Add your take"
          onPosted={(quote) => navigate(`/posts/${quote.postId}`)}
        />
      )}

      <section aria-labelledby="replies-heading" className="mt-2 overflow-hidden rounded-xl ring-1 ring-foreground/10">
        <h2 id="replies-heading" className="border-b px-4 py-2 text-sm font-semibold">
          Replies
        </h2>
        {canInteract && (
          <div className="border-b bg-muted/50 p-4">
            <Composer
              inline
              parentPostId={postId}
              placeholder="Post your reply"
              submitLabel="Reply"
              onPosted={() => queryClient.invalidateQueries({ queryKey: ['replies', postId] })}
            />
          </div>
        )}
        {replies.isError && <p className="p-4 text-destructive">{errorMessage(replies.error)}</p>}
        <div className="divide-y">
          {replies.data?.pages
            .flatMap((page) => page.items)
            .map((reply) => (
              <PostCard key={reply.postId} post={reply} variant="row" />
            ))}
        </div>
        {replies.data?.pages[0].items.length === 0 && <p className="p-4 text-muted-foreground">No replies yet.</p>}
        <div className="border-t empty:hidden">
          <LoadMore query={replies} />
        </div>
      </section>
    </>
  );
}
