import { screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import NotificationsPage from './NotificationsPage.jsx';
import { makePost, makeUser } from '../../test/fixtures.js';
import { renderWithProviders } from '../../test/render.jsx';
import { API, server } from '../../test/server.js';

const me = makeUser({ username: 'alice' });
const bob = makeUser({ username: 'bob', displayName: 'Bob' });

const notification = (fields) => ({
  notificationId: `n-${Math.random()}`,
  actor: bob,
  post: null,
  read: false,
  createdAt: '2026-03-01T10:00:00.000Z',
  ...fields,
});

// Serves the given pages of notifications (by cursor) and records every mark-read call.
function serve(...pageList) {
  const marked = [];
  server.use(
    http.get(`${API}/notifications`, ({ request }) => {
      const cursor = new URL(request.url).searchParams.get('cursor');
      const index = cursor ? Number(cursor) : 0;
      return HttpResponse.json({ items: pageList[index], nextCursor: pageList[index + 1] ? String(index + 1) : null });
    }),
    http.put(`${API}/notifications/read`, async ({ request }) => {
      marked.push((await request.json()).upTo);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return marked;
}

describe('NotificationsPage', () => {
  it('redirects to /login when logged out', () => {
    const { router } = renderWithProviders(<NotificationsPage />, { me: null, path: '/notifications' });
    expect(router.state.location.pathname).toBe('/login');
  });

  it('shows each kind of notification, with the post where there is one', async () => {
    serve([
      notification({ type: 'like', post: makePost({ author: me, content: 'My post' }) }),
      notification({ type: 'follow', read: true }),
    ]);
    renderWithProviders(<NotificationsPage />, { me });

    const items = await screen.findAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Bob liked your post');
    expect(items[0]).toHaveTextContent('My post');
    expect(items[0]).toHaveTextContent('Unread');
    expect(items[1]).toHaveTextContent('Bob followed you');
    expect(items[1]).not.toHaveTextContent('Unread');
    expect(screen.getAllByRole('link', { name: 'Bob' })[0]).toHaveAttribute('href', '/bob');
  });

  it('marks read up to the newest item shown, once', async () => {
    const marked = serve([
      notification({ type: 'reply', createdAt: '2026-03-02T09:00:00.000Z' }),
      notification({ type: 'quote', createdAt: '2026-03-01T09:00:00.000Z' }),
    ]);
    renderWithProviders(<NotificationsPage />, { me });

    await waitFor(() => expect(marked).toEqual(['2026-03-02T09:00:00.000Z']));
    await delay(30);
    expect(marked).toHaveLength(1);
  });

  it("doesn't mark read when the newest is already read", async () => {
    const marked = serve([notification({ type: 'repost', read: true })]);
    renderWithProviders(<NotificationsPage />, { me });

    await screen.findByText(/reposted your post/);
    await delay(30);
    expect(marked).toEqual([]);
  });

  it('says when there are none', async () => {
    serve([]);
    renderWithProviders(<NotificationsPage />, { me });
    expect(await screen.findByText('No notifications yet.')).toBeInTheDocument();
  });

  it('loads more pages', async () => {
    serve([notification({ type: 'like' })], [notification({ type: 'follow' })]);
    const { user } = renderWithProviders(<NotificationsPage />, { me });

    await user.click(await screen.findByRole('button', { name: 'Load more' }));

    expect(await screen.findByText(/followed you/)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });
});
