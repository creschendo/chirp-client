// A post, its direct replies (oldest first, paginated), and boxes to reply to or quote it.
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
      <PostCard post={post.data} linked={false} />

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
      {canInteract && (
        <Composer
          parentPostId={postId}
          placeholder="Post your reply"
          onPosted={() => queryClient.invalidateQueries({ queryKey: ['replies', postId] })}
        />
      )}

      <h2 className="mt-2 text-lg font-semibold">Replies</h2>
      {replies.isError && <p className="text-destructive">{errorMessage(replies.error)}</p>}
      {replies.data?.pages
        .flatMap((page) => page.items)
        .map((reply) => (
          <PostCard key={reply.postId} post={reply} />
        ))}
      {replies.data?.pages[0].items.length === 0 && <p className="text-muted-foreground">No replies yet.</p>}
      <LoadMore query={replies} />
    </>
  );
}
