# chirp-client

Frontend for Chirp, a Twitter clone. React + Vite, talking to [chirp-service](../chirp-service) over its REST API.

## Running locally

1. Start chirp-service (from `chirp-service/`: `npm run dev:all`). It must allow this origin: its `CLIENT_ORIGIN`
   is `http://localhost:5173`.
2. Install and start the client:

   ```sh
   npm install
   npm run dev
   ```

3. Open http://localhost:5173

The API URL defaults to `http://localhost:4000`; set `VITE_API_URL` in `.env` to change it (see `.env.example`).

## Scripts

| Script            | Purpose                                 |
| ----------------- | --------------------------------------- |
| `npm run dev`     | Dev server on port 5173 with hot reload |
| `npm run build`   | Production build into `dist/`           |
| `npm run preview` | Serve the production build              |
| `npm run format`  | Format with Prettier                    |

## Structure

```
src/
  main.jsx            React root, TanStack Query and router providers
  App.jsx             route table
  api/                one file per backend module; the only code that makes HTTP requests
    client.js         fetch wrapper: cookies, JSON, errors, refresh-and-retry on 401
  features/           screens and their components, grouped like the backend's modules
    auth/             login, sign up, useMe() (the current user)
    profile/          profile page, edit form, follow buttons, follower/following lists
    posts/            home, composer, post card, post page with replies
    timeline/         Feed: the home timeline and a profile's posts, with "load more"
  components/         shared UI (layout, "load more")
    ui/               shadcn/ui components (generated, then ours to edit)
  lib/                small helpers (formatting; utils.js has cn() for class names)
  index.css           Tailwind + the theme tokens (colors, radius, font, dark mode)
```

## Styling

[shadcn/ui](https://ui.shadcn.com) components on Tailwind CSS v4, in plain JavaScript (`components.json` has
`"tsx": false`).

- Use components from `@/components/ui/...` and Tailwind classes; there's no hand-written CSS per component.
- The look is black and white, minimal: colors are tokens in `src/index.css` (`bg-card`, `text-muted-foreground`,
  `bg-primary` is black, white in dark mode). The only color is `text-destructive` red, for errors and Delete.
  Change the look there.
- Links in text are underlined lightly; names and timestamps opt out with `no-underline hover:underline`.
- Dark mode follows the OS setting (`dark:` is a `prefers-color-scheme` media query).
- Add a component: `npx shadcn@latest add <name> -y`. It lands in `src/components/ui/`.
- Prettier sorts Tailwind classes (`prettier-plugin-tailwindcss`); run `npm run format`.
- `@/` means `src/` (set in `vite.config.js` and `jsconfig.json`).

## How auth works here

- The server sets two `httpOnly` cookies on login/sign-up. JavaScript never sees the tokens; every request sends
  them because `api/client.js` uses `credentials: 'include'`.
- When a request gets a 401 (the 15-minute access token expired), `client.js` calls `POST /auth/refresh` once and
  retries. Concurrent 401s share one refresh: two refreshes with the same token look like theft to the server, which
  would log the user out everywhere.
- `useMe()` returns the current user or `null`; login and sign-up put the returned account straight into its cache.

## Data fetching

Server data goes through TanStack Query: `useQuery` for single resources, `useInfiniteQuery` for paginated lists.
The API's lists return `{ items, nextCursor }`, which maps directly onto `getNextPageParam`.

Feeds are cached under `['timeline', ...]`. Anything that changes what a feed shows invalidates that prefix so
every feed refetches: posting (Composer), deleting (PostCard), following/unfollowing (FollowButtons) and editing
your display name (EditProfileForm).

## Not built yet

- Follow state on profiles: the API has no "you follow them" flag yet, so profiles show both Follow and Unfollow
- Counts, likes, reposts, bookmarks, notifications, messages: planned in [docs/ui-plan.md](docs/ui-plan.md)
