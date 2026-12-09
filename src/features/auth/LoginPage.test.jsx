import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import LoginPage from './LoginPage.jsx';
import { renderWithProviders } from '../../test/render.jsx';
import { API, server } from '../../test/server.js';

describe('LoginPage', () => {
  it('logs in, caches the account and goes home', async () => {
    let body;
    const account = { userId: 'u1', username: 'alice' };
    server.use(
      http.post(`${API}/auth/login`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(account);
      }),
    );
    const { user, router, queryClient } = renderWithProviders(<LoginPage />, { path: '/login' });

    await user.type(screen.getByLabelText('Username or email'), 'alice');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(body).toEqual({ login: 'alice', password: 'secret123' });
    expect(queryClient.getQueryData(['me'])).toEqual(account);
  });

  it('shows the error and stays put', async () => {
    server.use(
      http.post(`${API}/auth/login`, () => HttpResponse.json({ error: 'Invalid credentials' }, { status: 401 })),
    );
    const { user, router } = renderWithProviders(<LoginPage />, { path: '/login' });

    await user.type(screen.getByLabelText('Username or email'), 'alice');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('links to sign up', () => {
    renderWithProviders(<LoginPage />, { path: '/login' });
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register');
  });
});
