import { screen, waitFor, within } from '@testing-library/react';
import { useQuery } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import PostCard from './PostCard.jsx';
import { makePost, makeUser } from '../../test/fixtures.js';
import { createTestQueryClient, renderWithProviders } from '../../test/render.jsx';
import { API, server } from '../../test/server.js';

const alice = makeUser({ username: 'alice', displayName: 'Alice' });
const bob = makeUser({ username: 'bob', displayName: 'Bob' });

// Reads the post from the cache like a real page does, so optimistic updates show up.
function CachedPost({ postId }) {
  const { data } = useQuery({ queryKey: ['post', postId], queryFn: () => null, enabled: false });
  return <PostCard post={data} />;
}

describe('PostCard', () => {
  it('shows the author, content and time', () => {
    renderWithProviders(<PostCard post={makePost({ author: bob, content: 'Hi there' })} />);

    expect(screen.getByText('Hi there')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bob @bob' })).toHaveAttribute('href', '/bob');
  });

  it('shows a deleted post as a placeholder', () => {
    renderWithProviders(<PostCard post={makePost({ deleted: true, content: null })} />);

    expect(screen.getByText('This post was deleted.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('names who reposted it, or "You"', () => {
    const repost = (user) => makePost({ author: bob, repost: { repostId: 'r', user, repostedAt: '2026-03-02' } });

    const { unmount } = renderWithProviders(<PostCard post={repost(bob)} />, { me: alice });
    expect(screen.getByText(/reposted/)).toHaveTextContent('Bob reposted');
    unmount();

    renderWithProviders(<PostCard post={repost(alice)} />, { me: alice });
    expect(screen.getByText(/reposted/)).toHaveTextContent('You reposted');
  });

  it('says "Replying to" in a feed but not as a row under its parent', () => {
    const reply = makePost({ parentPostId: 'p0' });

    const { unmount } = renderWithProviders(<PostCard post={reply} />);
    expect(screen.getByText(/Replying to/)).toBeInTheDocument();
    unmount();

    renderWithProviders(<PostCard post={reply} variant="row" />);
    expect(screen.queryByText(/Replying to/)).not.toBeInTheDocument();
  });

  it('embeds a quoted post without its own action bar', () => {
    const quoted = makePost({ author: alice, content: 'The original', quotedPostId: 'deeper' });
    renderWithProviders(<PostCard post={makePost({ author: bob, quotedPost: quoted })} />, { me: bob });

    expect(screen.getByText('The original')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'another post' })).toHaveAttribute('href', '/posts/deeper');
    expect(screen.getAllByRole('button', { name: 'Like' })).toHaveLength(1);
  });

  it('opens the post when the card is clicked', async () => {
    const post = makePost({ content: 'Click me' });
    const { user, router } = renderWithProviders(<PostCard post={post} />);

    await user.click(screen.getByText('Click me'));
    expect(router.state.location.pathname).toBe(`/posts/${post.postId}`);
  });

  it('follows links inside the card instead of opening the post', async () => {
    const { user, router } = renderWithProviders(<PostCard post={makePost({ author: bob })} />);

    await user.click(screen.getByRole('link', { name: 'Bob @bob' }));
    expect(router.state.location.pathname).toBe('/bob');
  });

  it("doesn't navigate when linked is false", async () => {
    const { user, router } = renderWithProviders(<PostCard post={makePost({ content: 'Stay' })} linked={false} />);

    await user.click(screen.getByText('Stay'));
    expect(router.state.location.pathname).toBe('/');
  });

  it('offers Delete on your own posts only', async () => {
    let deleted;
    server.use(
      http.delete(`${API}/posts/:id`, ({ params }) => {
        deleted = params.id;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const mine = makePost({ author: alice });

    const { unmount } = renderWithProviders(<PostCard post={makePost({ author: bob })} />, { me: alice });
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    unmount();

    const { user } = renderWithProviders(<PostCard post={mine} />, { me: alice });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(deleted).toBe(mine.postId));
  });

  describe('action bar', () => {
    it('shows counts, and links every action to /login when logged out', () => {
      const post = makePost({ engagement: { likeCount: 4, replyCount: 2 } });
      renderWithProviders(<PostCard post={post} />);

      const like = screen.getByRole('link', { name: 'Like' });
      expect(like).toHaveAttribute('href', '/login');
      expect(like).toHaveTextContent('4');
      expect(screen.getByRole('link', { name: 'Reply' })).toHaveTextContent('2');
      for (const name of ['Reply', 'Repost', 'Quote', 'Bookmark']) {
        expect(screen.getByRole('link', { name })).toHaveAttribute('href', '/login');
      }
    });

    it('links Reply and Quote to the post page when logged in', () => {
      const post = makePost();
      renderWithProviders(<PostCard post={post} />, { me: alice });

      expect(screen.getByRole('link', { name: 'Reply' })).toHaveAttribute('href', `/posts/${post.postId}`);
      expect(screen.getByRole('link', { name: 'Quote' })).toHaveAttribute('href', `/posts/${post.postId}`);
    });

    it('toggles a like, without opening the post', async () => {
      server.use(http.post(`${API}/posts/:id/like`, () => new HttpResponse(null, { status: 204 })));
      const post = makePost({ engagement: { likeCount: 1 } });
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['post', post.postId], post);
      const { user, router } = renderWithProviders(<CachedPost postId={post.postId} />, { me: alice, queryClient });

      const like = screen.getByRole('button', { name: 'Like' });
      expect(like).toHaveAttribute('aria-pressed', 'false');
      await user.click(like);

      const unlike = await screen.findByRole('button', { name: 'Unlike' });
      expect(unlike).toHaveAttribute('aria-pressed', 'true');
      expect(unlike).toHaveTextContent('2');
      expect(router.state.location.pathname).toBe('/');
    });

    it('shows an error when a toggle fails', async () => {
      server.use(
        http.post(`${API}/posts/:id/bookmark`, () => HttpResponse.json({ error: 'Post not found' }, { status: 404 })),
      );
      const { user } = renderWithProviders(<PostCard post={makePost()} />, { me: alice });

      await user.click(screen.getByRole('button', { name: 'Bookmark' }));
      expect(await within(screen.getByRole('article')).findByText('Post not found')).toBeInTheDocument();
    });
  });
});
