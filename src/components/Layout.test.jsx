import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import Layout from './Layout.jsx';
import { makeUser } from '../test/fixtures.js';
import { renderWithProviders } from '../test/render.jsx';
import { API, server } from '../test/server.js';

const me = makeUser({ username: 'alice' });

// The badges' sources: the notification count and the inbox's unread counts.
function serveCounts({ notifications = 0, conversations = [] } = {}) {
  server.use(
    http.get(`${API}/notifications/unread-count`, () => HttpResponse.json({ count: notifications })),
    http.get(`${API}/conversations`, () =>
      HttpResponse.json({ items: conversations.map((unreadCount) => ({ unreadCount })), nextCursor: null }),
    ),
  );
}

describe('Layout', () => {
  it('offers log in and sign up when logged out, and fetches no counts', () => {
    renderWithProviders(<Layout />, { me: null });

    expect(screen.getByRole('link', { name: 'Chirp' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register');
    expect(screen.queryByRole('link', { name: /Notifications/ })).not.toBeInTheDocument();
  });

  it('shows the nav links when logged in', async () => {
    serveCounts();
    renderWithProviders(<Layout />, { me });

    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute('href', '/notifications');
    expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute('href', '/messages');
    expect(screen.getByRole('link', { name: 'Bookmarks' })).toHaveAttribute('href', '/bookmarks');
    expect(screen.getByRole('link', { name: '@alice' })).toHaveAttribute('href', '/alice');
  });

  it('puts unread counts on the icons, capped at 99+', async () => {
    serveCounts({ notifications: 3, conversations: [60, 0, 45] });
    renderWithProviders(<Layout />, { me });

    const notifications = await screen.findByRole('link', { name: 'Notifications (3 unread)' });
    expect(notifications).toHaveTextContent('3');
    const messages = await screen.findByRole('link', { name: 'Messages (105 unread)' });
    expect(messages).toHaveTextContent('99+');
  });

  it('logs out, drops the cache and goes to /login', async () => {
    serveCounts();
    let loggedOut = false;
    server.use(
      http.post(`${API}/auth/logout`, () => {
        loggedOut = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, router, queryClient } = renderWithProviders(<Layout />, { me });

    await user.click(screen.getByRole('button', { name: 'Log out' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(loggedOut).toBe(true);
    expect(queryClient.getQueryData(['me'])).toBeUndefined();
  });
});
