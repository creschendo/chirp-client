import { screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import UserPicker from './UserPicker.jsx';
import { makeUser } from '../../test/fixtures.js';
import { renderWithProviders } from '../../test/render.jsx';
import { API, server } from '../../test/server.js';

const me = makeUser({ username: 'alice', displayName: 'Alice' });
const people = ['bob', 'carol', 'dan', 'erin', 'frank', 'grace', 'heidi'].map((username) => makeUser({ username }));
const [bob, carol, dan] = people;

// UserPicker is controlled; this holds its selection like the page around it does.
function Picker({ exclude, initial = [] }) {
  const [selected, setSelected] = useState(initial);
  return (
    <>
      <UserPicker me={me} selected={selected} onChange={setSelected} exclude={exclude} />
      <output aria-label="selection">{selected.map((user) => user.username).join(',')}</output>
    </>
  );
}

// Serves the people you follow, and a search that records each q it was asked for.
function serve({ following = people, search = () => [] } = {}) {
  const queries = [];
  server.use(
    http.get(`${API}/users/alice/following`, () => HttpResponse.json({ items: following, nextCursor: null })),
    http.get(`${API}/users`, ({ request }) => {
      const q = new URL(request.url).searchParams.get('q');
      queries.push(q);
      return HttpResponse.json({ items: search(q) });
    }),
  );
  return queries;
}

const optionNames = () =>
  screen.queryAllByRole('listitem').map((item) => item.querySelector('button:not([aria-label])')?.textContent);
const selection = () => screen.getByRole('status', { name: 'selection' }).textContent;

describe('UserPicker', () => {
  it('offers up to 5 people you follow when the box is empty, leaving out excluded ones', async () => {
    serve();
    renderWithProviders(<Picker exclude={[carol.userId]} />, { me });

    expect(await screen.findByText('People you follow')).toBeInTheDocument();
    await waitFor(() => expect(optionNames()).toHaveLength(5));
    expect(optionNames()).toEqual(['Bob@bob', 'Dan@dan', 'Erin@erin', 'Frank@frank', 'Grace@grace']);
  });

  it('picks someone from the list and shows them as a chip', async () => {
    serve();
    const { user } = renderWithProviders(<Picker />, { me });

    await user.click(await screen.findByRole('button', { name: /Bob/ }));

    expect(selection()).toBe('bob');
    expect(screen.getByRole('list', { name: 'Picked' })).toHaveTextContent('Bob @bob');
    // Picked people leave the suggestions.
    expect(optionNames()).not.toContain('Bob@bob');
  });

  it('removes a chip', async () => {
    serve();
    const { user } = renderWithProviders(<Picker initial={[bob, dan]} />, { me });

    await user.click(screen.getByRole('button', { name: 'Remove @bob' }));
    expect(selection()).toBe('dan');
  });

  it('searches once typing pauses, without the leading @', async () => {
    const queries = serve({ search: (q) => people.filter((p) => p.username.includes(q)) });
    const { user } = renderWithProviders(<Picker />, { me });

    await user.type(screen.getByRole('searchbox', { name: 'Search people' }), '@car');

    expect(await screen.findByText('Results')).toBeInTheDocument();
    await waitFor(() => expect(optionNames()).toEqual(['Carol@carol']));
    expect(queries).toEqual(['car']);
  });

  it('leaves you out of results, and says when nobody else matches', async () => {
    serve({ search: () => [me] });
    const { user } = renderWithProviders(<Picker />, { me });

    await user.type(screen.getByRole('searchbox', { name: 'Search people' }), 'alice');

    expect(await screen.findByText('No one else matches “alice”.')).toBeInTheDocument();
  });

  it('Enter picks the top result and clears the box', async () => {
    serve({ search: () => [carol, dan] });
    const { user } = renderWithProviders(<Picker />, { me });
    const box = screen.getByRole('searchbox', { name: 'Search people' });

    await user.type(box, 'c');
    await waitFor(() => expect(optionNames()).toEqual(['Carol@carol', 'Dan@dan']));
    await user.keyboard('{Enter}');

    expect(selection()).toBe('carol');
    expect(box).toHaveValue('');
  });
});
