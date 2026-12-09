import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import Composer from './Composer.jsx';
import { makePost } from '../../test/fixtures.js';
import { renderWithProviders } from '../../test/render.jsx';
import { API, server } from '../../test/server.js';

const box = () => screen.getByRole('textbox', { name: "What's happening?" });
const postButton = () => screen.getByRole('button', { name: 'Post' });

describe('Composer', () => {
  it('can only post once there is text, and counts it', async () => {
    const { user } = renderWithProviders(<Composer />);

    expect(postButton()).toBeDisabled();
    expect(screen.getByText('0/280')).toBeInTheDocument();

    await user.type(box(), '   ');
    expect(postButton()).toBeDisabled();

    await user.type(box(), 'hello');
    expect(postButton()).toBeEnabled();
    expect(screen.getByText('5/280')).toBeInTheDocument();
  });

  it('blocks posts over 280 characters', async () => {
    const { user } = renderWithProviders(<Composer />);

    await user.click(box());
    await user.paste('a'.repeat(281));

    expect(screen.getByText('281/280')).toBeInTheDocument();
    expect(postButton()).toBeDisabled();
  });

  it('posts, clears the box and reports the new post', async () => {
    let body;
    const created = makePost({ content: 'hello' });
    server.use(
      http.post(`${API}/posts`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    const onPosted = vi.fn();
    const { user } = renderWithProviders(<Composer parentPostId="p1" onPosted={onPosted} />);

    await user.type(box(), 'hello');
    await user.click(postButton());

    await waitFor(() => expect(onPosted).toHaveBeenCalledWith(created));
    expect(body).toEqual({ content: 'hello', parentPostId: 'p1' });
    expect(box()).toHaveValue('');
  });

  it("shows the server's error and keeps the text", async () => {
    server.use(
      http.post(`${API}/posts`, () =>
        HttpResponse.json({ error: 'Validation failed', issues: [{ message: 'Too long' }] }, { status: 400 }),
      ),
    );
    const { user } = renderWithProviders(<Composer />);

    await user.type(box(), 'hello');
    await user.click(postButton());

    expect(await screen.findByText('Validation failed: Too long')).toBeInTheDocument();
    expect(box()).toHaveValue('hello');
  });

  it('inline: hides the count until you type, and uses the given labels', async () => {
    const { user } = renderWithProviders(<Composer inline placeholder="Post your reply" submitLabel="Reply" />);

    expect(screen.queryByText('0/280')).not.toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Post your reply' }), 'hi');
    expect(screen.getByText('2/280')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reply' })).toBeEnabled();
  });
});
