import { screen, waitFor } from '@testing-library/react';
import { useQuery } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import FollowButton from './FollowButton.jsx';
import { getProfile } from '../../api/users.js';
import { makeUser } from '../../test/fixtures.js';
import { createTestQueryClient, deferred, renderWithProviders } from '../../test/render.jsx';
import { API, server } from '../../test/server.js';

const alice = makeUser({ username: 'alice' });
const profileKey = ['profile', 'bob'];

// The profile page in miniature: the button and the follower count, both from the cached profile.
function Profile({ me }) {
  const { data } = useQuery({ queryKey: profileKey, queryFn: () => getProfile('bob'), staleTime: Infinity });
  return (
    <>
      <FollowButton user={data} me={me} profileKey={profileKey} />
      <p>{data.followerCount} followers</p>
    </>
  );
}

// Seeds the cached profile and serves it from GET /users/bob, which the button refetches once it's done.
function renderProfile({ me = alice, ...profile } = {}) {
  const server_ = { userId: 'user-bob', username: 'bob', displayName: 'Bob', isFollowing: false, followerCount: 3 };
  Object.assign(server_, profile);
  server.use(http.get(`${API}/users/bob`, () => HttpResponse.json(server_)));
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(profileKey, { ...server_ });
  return { ...renderWithProviders(<Profile me={me} />, { me, queryClient }), profile: server_ };
}

describe('FollowButton', () => {
  it('links to /login when logged out', () => {
    renderProfile({ me: null });
    expect(screen.getByRole('link', { name: 'Follow' })).toHaveAttribute('href', '/login');
  });

  it('follows at once, then keeps what the server says', async () => {
    const reply = deferred();
    let requested;
    const { profile, user } = renderProfile();
    server.use(
      http.post(`${API}/users/me/following/:id`, async ({ params }) => {
        requested = params.id;
        await reply.promise;
        Object.assign(profile, { isFollowing: true, followerCount: 4 });
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Follow @bob' }));

    // Optimistic, before the server has answered.
    const button = await screen.findByRole('button', { name: 'Unfollow @bob' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveTextContent('Following');
    expect(screen.getByText('4 followers')).toBeInTheDocument();
    expect(requested).toBe('user-bob');

    reply.resolve();
    await waitFor(() => expect(button).toBeEnabled());
    expect(screen.getByText('4 followers')).toBeInTheDocument();
  });

  it('unfollows', async () => {
    let method;
    const { profile, user } = renderProfile({ isFollowing: true, followerCount: 4 });
    server.use(
      http.delete(`${API}/users/me/following/:id`, ({ request }) => {
        method = request.method;
        Object.assign(profile, { isFollowing: false, followerCount: 3 });
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Unfollow @bob' }));

    expect(await screen.findByRole('button', { name: 'Follow @bob' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('3 followers')).toBeInTheDocument();
    expect(method).toBe('DELETE');
  });

  it('rolls back and shows the error when the request fails', async () => {
    const { user } = renderProfile();
    server.use(
      http.post(`${API}/users/me/following/:id`, () => HttpResponse.json({ error: 'User not found' }, { status: 404 })),
    );

    await user.click(screen.getByRole('button', { name: 'Follow @bob' }));

    expect(await screen.findByText('User not found')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Follow @bob' })).toBeInTheDocument();
    expect(screen.getByText('3 followers')).toBeInTheDocument();
  });

  it("doesn't invent a count the profile doesn't have", async () => {
    const reply = deferred();
    const { user } = renderProfile({ followerCount: undefined });
    server.use(
      http.post(`${API}/users/me/following/:id`, async () => {
        await reply.promise;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Follow @bob' }));

    await screen.findByRole('button', { name: 'Unfollow @bob' });
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    reply.resolve();
  });
});
