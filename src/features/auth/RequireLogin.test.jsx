import { screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import RequireLogin from './RequireLogin.jsx';
import { renderWithProviders } from '../../test/render.jsx';
import { API, server } from '../../test/server.js';

const page = <RequireLogin>{(me) => <p>Hello {me.username}</p>}</RequireLogin>;

describe('RequireLogin', () => {
  it('renders the page with the logged-in user', () => {
    renderWithProviders(page, { me: { userId: 'u1', username: 'alice' } });
    expect(screen.getByText('Hello alice')).toBeInTheDocument();
  });

  it('redirects to /login when logged out', () => {
    const { router } = renderWithProviders(page, { me: null });
    expect(router.state.location.pathname).toBe('/login');
  });

  it('waits for the account to load', async () => {
    server.use(
      http.get(`${API}/users/me`, async () => {
        await delay(20);
        return HttpResponse.json({ userId: 'u1', username: 'alice' });
      }),
    );
    renderWithProviders(page, { fetchMe: true });

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(await screen.findByText('Hello alice')).toBeInTheDocument();
  });

  it('redirects once the account turns out to be logged out', async () => {
    server.use(
      http.get(`${API}/users/me`, () => HttpResponse.json({ error: 'Unauthorized' }, { status: 401 })),
      http.post(`${API}/auth/refresh`, () => HttpResponse.json({ error: 'Unauthorized' }, { status: 401 })),
    );
    const { router } = renderWithProviders(page, { fetchMe: true });

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});
