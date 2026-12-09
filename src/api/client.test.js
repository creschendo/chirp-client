import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { api, ApiError, query } from './client.js';
import { API, server } from '../test/server.js';

describe('query', () => {
  it('skips null and undefined values', () => {
    expect(query({ limit: 20, cursor: null, q: undefined })).toBe('?limit=20');
  });

  it('is empty when nothing is left', () => {
    expect(query({ cursor: null })).toBe('');
  });

  it('encodes values', () => {
    expect(query({ q: 'a b&c' })).toBe('?q=a+b%26c');
  });
});

describe('ApiError', () => {
  it("uses the server's error message", () => {
    const err = new ApiError(400, { error: 'Validation failed' });
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe('Validation failed');
    expect(err.status).toBe(400);
    expect(err.body).toEqual({ error: 'Validation failed' });
  });

  it('falls back to the status without a body', () => {
    expect(new ApiError(502, null).message).toBe('Request failed (502)');
  });
});

describe('api', () => {
  it('returns parsed JSON and always sends cookies', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    server.use(http.get(`${API}/posts/1`, () => HttpResponse.json({ postId: '1' })));

    await expect(api('/posts/1')).resolves.toEqual({ postId: '1' });
    expect(fetchSpy).toHaveBeenCalledWith(`${API}/posts/1`, expect.objectContaining({ credentials: 'include' }));
  });

  it('sends a body as JSON', async () => {
    let received;
    server.use(
      http.post(`${API}/posts`, async ({ request }) => {
        received = { type: request.headers.get('content-type'), body: await request.json() };
        return HttpResponse.json({ postId: '2' }, { status: 201 });
      }),
    );

    await api('/posts', { method: 'POST', body: { content: 'hi' } });
    expect(received).toEqual({ type: 'application/json', body: { content: 'hi' } });
  });

  it('sends no Content-Type without a body', async () => {
    let type = 'unset';
    server.use(
      http.delete(`${API}/posts/1`, ({ request }) => {
        type = request.headers.get('content-type');
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await api('/posts/1', { method: 'DELETE' });
    expect(type).toBeNull();
  });

  it('returns null for 204', async () => {
    server.use(http.put(`${API}/x`, () => new HttpResponse(null, { status: 204 })));
    await expect(api('/x', { method: 'PUT' })).resolves.toBeNull();
  });

  it('throws ApiError with the status and body on failure', async () => {
    server.use(http.get(`${API}/x`, () => HttpResponse.json({ error: 'Post not found' }, { status: 404 })));

    const err = await api('/x').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(404);
    expect(err.message).toBe('Post not found');
  });

  it('throws ApiError when the error body is not JSON', async () => {
    server.use(http.get(`${API}/x`, () => new HttpResponse('Bad gateway', { status: 502 })));
    await expect(api('/x')).rejects.toMatchObject({ status: 502, body: null, message: 'Request failed (502)' });
  });

  describe('on 401', () => {
    // A protected route that answers 401 until the session has been refreshed.
    function session({ refreshOk = true } = {}) {
      const state = { refreshed: false, refreshes: 0, calls: 0 };
      server.use(
        http.post(`${API}/auth/refresh`, async () => {
          state.refreshes += 1;
          await delay(20);
          state.refreshed = refreshOk;
          return new HttpResponse(null, { status: refreshOk ? 204 : 401 });
        }),
        http.all(`${API}/private/:name`, async ({ request, params }) => {
          state.calls += 1;
          if (!state.refreshed) return HttpResponse.json({ error: 'Unauthorized' }, { status: 401 });
          const body = request.method === 'GET' ? null : await request.json();
          return HttpResponse.json({ name: params.name, method: request.method, body });
        }),
      );
      return state;
    }

    it('refreshes once and retries with the same method and body', async () => {
      const state = session();
      await expect(api('/private/a', { method: 'POST', body: { n: 1 } })).resolves.toEqual({
        name: 'a',
        method: 'POST',
        body: { n: 1 },
      });
      expect(state).toMatchObject({ refreshes: 1, calls: 2 });
    });

    it('throws the 401 when the refresh fails', async () => {
      const state = session({ refreshOk: false });
      await expect(api('/private/a')).rejects.toMatchObject({ status: 401 });
      expect(state).toMatchObject({ refreshes: 1, calls: 1 });
    });

    it('retries only once', async () => {
      let refreshes = 0;
      server.use(
        http.post(`${API}/auth/refresh`, () => {
          refreshes += 1;
          return new HttpResponse(null, { status: 204 });
        }),
        http.get(`${API}/always-401`, () => HttpResponse.json({ error: 'Unauthorized' }, { status: 401 })),
      );

      await expect(api('/always-401')).rejects.toMatchObject({ status: 401 });
      expect(refreshes).toBe(1);
    });

    it('shares one refresh between concurrent requests', async () => {
      const state = session();
      const results = await Promise.all(['a', 'b', 'c'].map((name) => api(`/private/${name}`)));

      expect(results.map((r) => r.name)).toEqual(['a', 'b', 'c']);
      expect(state.refreshes).toBe(1);
    });

    it('does not refresh for /auth/ routes', async () => {
      let refreshes = 0;
      server.use(
        http.post(`${API}/auth/refresh`, () => {
          refreshes += 1;
          return new HttpResponse(null, { status: 204 });
        }),
        http.post(`${API}/auth/login`, () => HttpResponse.json({ error: 'Invalid credentials' }, { status: 401 })),
      );

      await expect(api('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({
        status: 401,
        message: 'Invalid credentials',
      });
      expect(refreshes).toBe(0);
    });
  });
});
