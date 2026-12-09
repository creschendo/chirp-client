import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { useEngagement } from './useEngagement.js';
import { makePost, pages, makeUser } from '../../test/fixtures.js';
import { createTestQueryClient, deferred } from '../../test/render.jsx';
import { API, server } from '../../test/server.js';

// The same post cached in several places, as it would be after browsing: a feed (as itself and as a repost), its own
// page, and someone's likes. Plus an unrelated post and a cache that doesn't hold posts.
function seed(engagement = {}) {
  const queryClient = createTestQueryClient();
  const post = makePost({ engagement: { likeCount: 2, repostCount: 1, ...engagement } });
  const other = makePost({ engagement: { likeCount: 5 } });
  const asRepost = { ...post, repost: { repostId: 'r1', user: makeUser(), repostedAt: post.createdAt } };
  queryClient.setQueryData(['timeline', 'home'], pages([post, other], [asRepost]));
  queryClient.setQueryData(['post', post.postId], post);
  queryClient.setQueryData(['likes', 'carol'], pages([post]));
  queryClient.setQueryData(['profile', 'bob'], { userId: 'b', postId: post.postId });

  const { result } = renderHook(() => useEngagement(post.postId), {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });

  // Every cached copy of the post's engagement, in a fixed order.
  const copies = () => {
    const timeline = queryClient.getQueryData(['timeline', 'home']);
    return [
      timeline.pages[0].items[0].engagement,
      timeline.pages[1].items[0].engagement,
      queryClient.getQueryData(['post', post.postId]).engagement,
      queryClient.getQueryData(['likes', 'carol']).pages[0].items[0].engagement,
    ];
  };
  return { queryClient, post, other, result, copies };
}

describe('useEngagement', () => {
  it('likes every cached copy at once, before the server answers', async () => {
    const reply = deferred();
    let calls = 0;
    server.use(
      http.post(`${API}/posts/:id/like`, async () => {
        calls += 1;
        await reply.promise;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { queryClient, post, other, result, copies } = seed();

    act(() => result.current.like.mutate(true));

    await waitFor(() => expect(copies().every((e) => e.liked && e.likeCount === 3)).toBe(true));
    expect(calls).toBe(1);

    // Untouched: other posts and caches that aren't post lists.
    const timeline = queryClient.getQueryData(['timeline', 'home']);
    expect(timeline.pages[0].items[1]).toEqual(other);
    expect(queryClient.getQueryData(['profile', 'bob'])).toEqual({ userId: 'b', postId: post.postId });

    reply.resolve();
    await waitFor(() => expect(result.current.like.isSuccess).toBe(true));
    expect(copies().every((e) => e.liked && e.likeCount === 3)).toBe(true);
  });

  it('unlikes', async () => {
    let method;
    server.use(
      http.delete(`${API}/posts/:id/like`, ({ request }) => {
        method = request.method;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { result, copies } = seed({ liked: true });

    act(() => result.current.like.mutate(false));

    await waitFor(() => expect(result.current.like.isSuccess).toBe(true));
    expect(method).toBe('DELETE');
    expect(copies().every((e) => !e.liked && e.likeCount === 1)).toBe(true);
  });

  it("doesn't move the count when the post is already in that state", async () => {
    server.use(http.post(`${API}/posts/:id/like`, () => new HttpResponse(null, { status: 204 })));
    const { result, copies } = seed({ liked: true });

    act(() => result.current.like.mutate(true));

    await waitFor(() => expect(result.current.like.isSuccess).toBe(true));
    expect(copies().every((e) => e.liked && e.likeCount === 2)).toBe(true);
  });

  it('reposts, moving the repost count', async () => {
    server.use(http.post(`${API}/posts/:id/repost`, () => HttpResponse.json({ repostId: 'r2' }, { status: 201 })));
    const { result, copies } = seed();

    act(() => result.current.repost.mutate(true));

    await waitFor(() => expect(result.current.repost.isSuccess).toBe(true));
    expect(copies().every((e) => e.reposted && e.repostCount === 2 && e.likeCount === 2)).toBe(true);
  });

  it('bookmarks without touching any count', async () => {
    server.use(http.post(`${API}/posts/:id/bookmark`, () => new HttpResponse(null, { status: 204 })));
    const { result, copies } = seed();

    act(() => result.current.bookmark.mutate(true));

    await waitFor(() => expect(result.current.bookmark.isSuccess).toBe(true));
    expect(copies().every((e) => e.bookmarked && e.likeCount === 2 && e.repostCount === 1)).toBe(true);
  });

  it('rolls every copy back when the request fails', async () => {
    server.use(
      http.post(`${API}/posts/:id/like`, () => HttpResponse.json({ error: 'Post not found' }, { status: 404 })),
    );
    const { result, copies } = seed();
    const before = copies();

    act(() => result.current.like.mutate(true));

    await waitFor(() => expect(result.current.like.isError).toBe(true));
    expect(copies()).toEqual(before);
    expect(result.current.like.error.message).toBe('Post not found');
  });
});
