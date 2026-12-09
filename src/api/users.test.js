import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { getMe, searchUsers } from './users.js';
import { API, server } from '../test/server.js';

describe('getMe', () => {
  it('returns the account', async () => {
    server.use(http.get(`${API}/users/me`, () => HttpResponse.json({ userId: 'u1', username: 'alice' })));
    await expect(getMe()).resolves.toEqual({ userId: 'u1', username: 'alice' });
  });

  it('returns null when logged out (refresh failed too)', async () => {
    server.use(
      http.get(`${API}/users/me`, () => HttpResponse.json({ error: 'Unauthorized' }, { status: 401 })),
      http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: 'Unauthorized' }, { status: 401 })),
    );
    await expect(getMe()).resolves.toBeNull();
  });

  it('rethrows other errors', async () => {
    server.use(http.get(`${API}/users/me`, () => HttpResponse.json({ error: 'Boom' }, { status: 500 })));
    await expect(getMe()).rejects.toMatchObject({ status: 500 });
  });
});

describe('searchUsers', () => {
  it('sends q and limit as a query string', async () => {
    let url;
    server.use(
      http.get(`${API}/users`, ({ request }) => {
        url = new URL(request.url);
        return HttpResponse.json({ items: [] });
      }),
    );

    await searchUsers('al ice', 5);
    expect(url.searchParams.get('q')).toBe('al ice');
    expect(url.searchParams.get('limit')).toBe('5');
  });
});
