// Renders a component the way the app does: inside a QueryClientProvider and a router.
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';

// Fresh per test: no retries (a failed request should fail now), and nothing garbage-collected mid-test.
export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
}

// Any route the test didn't set up: shows where we ended up, so navigation can be asserted on.
function Elsewhere() {
  const location = useLocation();
  return <p data-testid="elsewhere">{location.pathname}</p>;
}

// options:
//   me: the logged-in user, or null for logged out (the default). Pass { fetchMe: true } instead to leave ['me'] empty,
//     so useMe() fetches /users/me through MSW.
//   path / route: the route pattern the element sits at, and the URL to start on (both default '/').
//   routes: extra { path, element } routes.
// Returns render's result plus queryClient, router (router.state.location is the current URL) and a userEvent user.
export function renderWithProviders(
  element,
  { me = null, fetchMe = false, path = '/', route = path, routes = [], queryClient = createTestQueryClient() } = {},
) {
  if (!fetchMe) queryClient.setQueryData(['me'], me);
  const router = createMemoryRouter([{ path, element }, ...routes, { path: '*', element: <Elsewhere /> }], {
    initialEntries: [route],
  });
  const user = userEvent.setup();
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...result, queryClient, router, user };
}

// A promise you resolve from the outside: hold an MSW handler open to see the optimistic state before the reply.
export function deferred() {
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
