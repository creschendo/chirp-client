# UI plan: hooking up the rest of the API

What chirp-service supports that the client doesn't use yet, as of milestones 4 (engagement), 5 (notifications,
minus real-time) and 6 (DMs, minus real-time). The client currently covers milestones 1–3: auth, profiles, posts
with replies and quotes, follows, and both timelines.

Steps 0–6 are done; real-time is what's left. Work through the rest in the order at the bottom.

## 0. Adopt shadcn/ui (done)

Build everything below with shadcn/ui components on Tailwind CSS v4, so new UI is styled once.

- [x] Tailwind v4 through `@tailwindcss/vite`; the `@` alias for `src/` (`vite.config.js` + `jsconfig.json`).
- [x] `npx shadcn@latest init -t vite -b radix -p nova`: JavaScript (`"tsx": false` in `components.json`),
      Radix primitives, the Nova preset (Lucide icons, Geist font). `src/lib/utils.js` re-exports `cn` from
      shadcn's `cn` package.
- [x] Theme: black and white, minimal, as shadcn tokens in `src/index.css` (`--primary` is black, white in dark mode; red only for destructive). Dark mode still
      follows the OS: the `dark` variant is a `prefers-color-scheme` media query, not shadcn's `.dark` class. A
      light/dark toggle would switch it to the class form (see the comment in `index.css`).
- [x] Components added: `button`, `card`, `input`, `textarea`, `label` (`src/components/ui/`).
- [x] Every existing screen converted from the old hand-written CSS classes to these components and Tailwind
      classes; the old stylesheet is gone. Posts are an `<article>` styled like a card rather than `<Card>`,
      because an embedded quote nests inside a post.
- [x] `prettier-plugin-tailwindcss` sorts class names (also inside `cn()` and `cva()`).

Adding more: `npx shadcn@latest add <name> -y` (e.g. `toggle tabs badge dialog sonner skeleton`). The code is
copied into `src/components/ui/` and is ours to edit; re-run `add` with `--overwrite` to take upstream changes.
Components each section below will want:

| Section            | Components                                                                  |
| ------------------ | --------------------------------------------------------------------------- |
| 2. Engagement      | `toggle`, `tooltip`, lucide icons (Heart, Repeat2, ...)                     |
| 3. Notifications   | `badge` (unread count), `skeleton`                                          |
| 4. Likes/bookmarks | `tabs`                                                                      |
| 5. Follow state    | `button` variants (already added)                                           |
| 6. Messages        | `scroll-area`, `command` (user picker), `dialog`, `dropdown-menu`, `avatar` |
| Everywhere         | `sonner` (toasts for mutation errors), `skeleton` (loading)                 |

## 1. Fix: feeds and reposts (done)

The timeline API now returns reposts, and two existing components don't handle them.

- [x] **Duplicate keys.** `Feed.jsx` keys items by `post.postId`, but a post can appear twice in one feed: as
      itself and as a repost. Key by `post.repost?.repostId ?? post.postId`.
- [x] **Reposts render as plain posts.** `PostCard.jsx` ignores `repost`, so a repost shows as the original author's
      post at the original time, out of order and with no reposter. When `post.repost` is set, show a line above the
      header: "🔁 {repost.user.displayName} reposted", linking to `/{repost.user.username}`. Built as `RepostedBy`
      in `PostCard.jsx` (a Lucide `Repeat2` icon; "You reposted" for your own). The post keeps its own time.

Timeline items are post views plus `repost: { repostId, user, repostedAt }` for a repost, `null` for a plain post.

## 2. Engagement action bar (done)

Every post view (not the embedded `quotedPost`) has:

```
engagement: { likeCount, repostCount, replyCount, quoteCount, liked, reposted, bookmarked }
```

`engagement` is `null` on deleted posts. Logged out, the counts are real and every flag is false.

- [x] `api/engagement.js`:
  - `like(postId)` / `unlike(postId)`: `POST` / `DELETE /posts/:id/like` → 204
  - `repost(postId)` / `unrepost(postId)`: `POST` (201 new / 200 existing, `{ repostId, repostedAt }`) /
    `DELETE /posts/:id/repost`
  - `bookmark(postId)` / `unbookmark(postId)`: `POST` / `DELETE /posts/:id/bookmark` → 204
  - All idempotent, so a double click is harmless. Liking/reposting/bookmarking a deleted post is 404; undoing
    always works.
- [x] Action bar in `PostCard` (not when `embedded` or deleted):
  - Reply count (links to the post page), repost toggle + count, quote count, like toggle + count, bookmark toggle
    (no count: bookmarks are private).
  - Highlighted from `liked` / `reposted` / `bookmarked`.
  - Logged out: show the counts, and make the buttons links to `/login`.
- [x] Cache updates. A toggle changes counts wherever the post appears. Pick one:
  - **Simple:** invalidate `['timeline']`, `['post']`, `['replies']`, `['likes']` and `['bookmarks']` on success.
  - **Better for a like button:** optimistic update. Patch `engagement` on every cached copy of the post (it can
    be in several feeds, and twice in one), then roll back on error.
- Built: `api/engagement.js`, `features/posts/useEngagement.js` (the optimistic toggles; on error it restores the
  caches and refetches, since the snapshot can predate another toggle), `features/posts/ActionBar.jsx` (Lucide icons;
  an action you've taken is a filled icon at full strength, no color; counts hidden at 0 and compact above 999 via
  `formatCount`). The Quote button opens the post page with its quote box already open (`state: { quote: true }`).
  Your own posts' Delete sits at the end of the bar. Liking refetches `['likes']`, bookmarking `['bookmarks']`.
- [x] A repost should also refetch `['timeline']`: it adds an item to your profile feed and your followers' home
      feeds.

## 3. Notifications (done)

Routes (all need login):

| Route                             | Returns                                                                |
| --------------------------------- | ---------------------------------------------------------------------- |
| `GET /notifications`              | `{ items, nextCursor }`, newest first                                  |
| `GET /notifications/unread-count` | `{ count }`                                                            |
| `PUT /notifications/read`         | 204. Body `{ upTo }`: marks everything at or before that time as read. |

Each item:
`{ notificationId, type, actor: { userId, username, displayName }, post, createdAt, read }`.

| `type`   | Text                         | `post` is                                 |
| -------- | ---------------------------- | ----------------------------------------- |
| `like`   | "{actor} liked your post"    | your post                                 |
| `repost` | "{actor} reposted your post" | your post                                 |
| `reply`  | "{actor} replied"            | their reply (its `parentPostId` is yours) |
| `quote`  | "{actor} quoted your post"   | their quote (embeds yours)                |
| `follow` | "{actor} followed you"       | `null`                                    |

- [x] `api/notifications.js`: `listNotifications(cursor)`, `getUnreadCount()`, `markRead(upTo)`.
- [x] `/notifications` page: `useInfiniteQuery` + `LoadMore`. One row per item; unread rows highlighted (from
      `read`). Show the post with `PostCard embedded` (or a short preview); follows link to the actor's profile.
- [x] Mark read: once the first page has rendered, call `markRead(items[0].createdAt)`, the newest item _shown_,
      not "now", so one that arrives meanwhile stays unread. Then invalidate `['notifications', 'unread-count']`.
      Listing doesn't mark anything read by itself. Marking never moves backward, so calling it again is harmless.
- [x] Unread badge in `Layout`'s nav when logged in: `useQuery` on the count with `refetchInterval` ~30–60 s and
      `refetchOnWindowFocus`. Polling stands in for real-time until the socket layer exists.
- [x] Anything that can create a notification for _someone else_ needs no client cache work. Your own count only
      changes from the server side.
- Built: `api/notifications.js`, `features/notifications/useUnreadCount.js` (`['notifications', 'unread-count']`,
  polled every 30 s and on window focus, only when logged in), `features/notifications/NotificationsPage.jsx`
  (`['notifications', 'list']`; logged out redirects to `/login`; a type icon, "{actor} {text}", the time and a dot
  on unread rows, which also get a grey background; the post as `PostCard embedded`). The mark-read call is skipped
  when the newest item is already read. The list keeps this visit's highlights until it's next fetched. The badge is
  shadcn `badge` on a bell icon in `Layout`'s nav, capped at 99+.
- Not done: the open page doesn't pick up new notifications until it's revisited (the badge does). Real-time, or
  polling the list, would fix that.

## 4. Likes tab and bookmarks page (done)

- [x] `GET /users/:username/likes` (public; optional auth for your flags) → `{ items, nextCursor }`, post views
      with `likedAt`, newest like first. A Posts / Likes tab on `ProfilePage`, reusing `Feed` with query key
      `['likes', username]`.
- [x] `GET /users/me/bookmarks` (login) → the same shape with `bookmarkedAt`. A `/bookmarks` route plus a nav link,
      reusing `Feed` with `['bookmarks']`. Every item has `bookmarked: true`. Unbookmarking should remove it from
      this list (invalidate or patch).
- Built: `listLikes` / `listBookmarks` in `api/engagement.js`. The profile tabs are links, not shadcn `tabs`: each
  is its own URL (`/:username` and `/:username/likes`), so a tab survives a reload and can be shared. `ProfilePage`
  takes a `tab` prop from the route. `features/posts/BookmarksPage.jsx` at `/bookmarks` (logged out redirects to
  `/login`), with a bookmark icon in the nav. Unliking or unbookmarking flips the icon at once and the post drops out
  of the list when it refetches (`useEngagement` already invalidates `['likes']` / `['bookmarks']`). Deleting a post
  now also refetches `['likes']` and `['bookmarks']`.
- Route note: `/bookmarks`, `/notifications` and `/messages` are static paths, so they win over `/:username`
  (see `App.jsx`). The flip side: a user named `bookmarks` would have no reachable profile page, so the backend may
  want to reserve these usernames.

## 5. Follow state and counts (done)

- [x] Backend: `GET /users/:username` doesn't say whether you follow them, or how many followers/following they
      have. The follows store already has `isFollowing` and `countFollows`, unused. Add `isFollowing` (with
      `optionalAuth`) and `followerCount` / `followingCount` to the profile response.
- [x] Client: replace `FollowButtons`' Follow + Unfollow pair with one toggle, and show the counts next to the
      Followers / Following links. Invalidate `['profile', username]` after a follow change.
- Built: the profile route now uses `optionalAuth` and returns `followerCount`, `followingCount` and `isFollowing`
  (`false` logged out and on your own profile), from the users service calling the follows store; API tests cover
  it. Client: `features/profile/FollowButton.jsx` replaces `FollowButtons`. It's optimistic like the engagement
  toggles (patches `isFollowing` and `followerCount` on the profile, rolls back on error), reads "Unfollow" on hover
  when you follow them, and links to `/login` when logged out. Afterwards it refetches `['profile']` (your own
  following count changes too), `['follows']` and `['timeline']`. The counts sit in the profile card as
  "12 Following" and "3 Followers" links.
- Not done: follower/following lists still have no per-row follow state or button.

## 6. Messages (done)

Ten routes under `/conversations`, all needing login. Non-members get 404.

| Route                                                | Use                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ |
| `POST /conversations` `{ userIds, name? }`           | One user: their direct chat (201 new / 200 existing). Two+: a new group (201). |
| `GET /conversations`                                 | Inbox: `{ items, nextCursor }`, most recent activity first                     |
| `GET /conversations/:id`                             | One conversation: participants, `lastReadAt`                                   |
| `GET /conversations/:id/messages`                    | History, newest first (reverse for display)                                    |
| `POST /conversations/:id/messages` `{ content }`     | Send (1–1000 characters)                                                       |
| `DELETE /conversations/:id/messages/:message_id`     | Delete your own message (shows as deleted)                                     |
| `PUT /conversations/:id/read`                        | Mark read                                                                      |
| `POST /conversations/:id/participants` `{ userIds }` | Add members (groups, max 20 people)                                            |
| `DELETE /conversations/:id/participants/me`          | Leave a group                                                                  |
| `PATCH /conversations/:id` `{ name }`                | Rename a group (`null` clears the name)                                        |

Inbox items: `{ conversationId, kind, name, participants (the others), lastMessage | null, unreadCount,
lastActivityAt }`. Messages: `{ messageId, conversationId, sender, content, createdAt, deleted }`.

- [x] `api/messages.js` for the routes above.
- [x] `/messages`: the inbox. Name a direct chat after the other person and an unnamed group after its members;
      show the last message preview and an unread count.
- [x] `/messages/:conversationId`: history with "load older" at the top (the API pages backwards), a send box, and
      delete on your own messages. Call mark-read when it opens and after sending.
- [x] New conversation: pick one user for a direct chat (opens the existing one if any), several for a group
      (optional name). Finding people uses `GET /users?q=` (added to chirp-service for this), plus "message" on a
      profile page.
- [x] Group settings: rename, add members, leave (leaving removes it from your inbox).
- [x] An unread total in the nav (sum of the inbox's `unreadCount`, or a dedicated count route later).
- [x] Until real-time: poll the open conversation (~5–10 s) and the inbox (~30 s).
- Built, in `features/messages/`:
  - `api/messages.js`: all ten routes.
  - `InboxPage` (`/messages`, `['conversations', 'inbox']`, polled 30 s): title, last message ("You: …", and the
    sender's name in groups), time, unread badge; unread rows bold.
  - `ConversationPage` (`/messages/:conversationId`; `['conversation', id]` and `['messages', id]`, polled 5 s):
    bubbles (yours right in solid black, theirs left in grey, the sender named above each run in a group), a scroll
    box that sticks to the bottom for new messages and keeps your place when "Load older" adds history above, delete
    on hover for your own (optimistic), a send box (Enter sends, Shift+Enter is a new line, a count near 1000).
    Marks read when a newer message from someone else shows up; sending is already read.
  - `NewConversationPage` (`/messages/new`) and `GroupSettings` (rename or clear, members, add, leave with a
    confirm step) share `UserPicker`: a search box (`GET /users?q=`, by username or display name, best matches
    first; waits 250 ms after typing stops; Enter picks the top result). With the box empty it offers the first page
    of people you follow.
  - `MessageButton` on profiles opens (or creates) your direct chat.
  - Deleting a direct chat (trash icon in its header, then a confirm bar): `PUT /conversations/:id/clear`, added to
    chirp-service for this. It's for you only; the other person keeps the messages and it comes back if they write
    again. Then back to the inbox. Groups have no delete: leaving is how one goes.
  - `names.js`: conversation titles ("Bob", "Bob, Carol and Dan", or the group's name) and sender names.
  - `useMessagesUnread`: the nav badge, summing `unreadCount` over the inbox's first 100 conversations. Anything that
    invalidates `['conversations']` refreshes it. The nav's icon links now share one `IconLink` in `Layout`.
  - `features/auth/RequireLogin.jsx`: the logged-out redirect, used by the messages pages.
- Not done: a new message scrolls you to the bottom even if you'd scrolled up to read; no day separators.

## Later: real-time

When the backend's Socket.IO layer lands (milestone 5's "Design real-time layer", see chirp-service's
`docs/realtime.md`), replace the polling: pushed notifications bump the badge and prepend to the list; pushed
messages append to the open conversation and update the inbox. Keep the REST fetches for catching up after a
reconnect.

## Order

1. Feed key and repost line (section 1). Small, and the timeline is wrong without it.
2. Engagement action bar (2): on every post, the biggest visible payoff.
3. Notifications page and badge (3). The seed gives `alice` unread ones to test with.
4. Likes tab and bookmarks page (4): mostly reusing `Feed`.
5. Follow flag and counts (5): backend first, then the toggle.
6. Messages (6): the largest piece; best done just before or with real-time.

## Gaps and limitations (sections 3–6)

Known shortcomings in what was built for notifications, likes and bookmarks, follows, the post page and messages.
Nothing here has been checked in a browser yet.

### Everywhere

- No ESLint config and no client CI workflow. `npm test` (Vitest, see the README) covers the API client, the
  optimistic toggles, Composer, PostCard, UserPicker, login and notifications, but not the messages, post, profile
  or sign-up pages.
- Errors show as inline red text under the control that failed. No toasts (`sonner`) and no loading skeletons:
  pages show "Loading…".
- Logged-out redirects are duplicated: the messages pages use `RequireLogin`, but `NotificationsPage` and
  `BookmarksPage` have their own copies of the same check.
- `/bookmarks`, `/notifications` and `/messages` shadow any user with that username (as `/posts` and `/login`
  already did). The backend should reserve these names at registration.

### Notifications

- The open page doesn't pick up new notifications; the badge does, but the list only updates when you come back.
- Opening the page marks everything up to the newest item read, including older ones on pages you never loaded,
  because read state is a single time per user rather than a flag per notification.
- Unread highlights last only for the current visit; after a refetch every row shows as read.
- No grouping ("Bob and 3 others liked your post"); one row per action. Grouping is deferred on the backend too.
- The embedded post has no engagement counts (the backend leaves them out), so you can't like or reply from the row;
  clicking it opens the post.

### Likes tab and bookmarks page

- Unliking or unbookmarking from those lists flips the icon at once, but the post stays until the refetch finishes,
  then drops out. There's no undo.
- When a post was liked or bookmarked (`likedAt` / `bookmarkedAt`) isn't shown; only the post's own time is.

### Follow state and counts

- Follower/following lists have no follow button or "follows you" flag per row; the backend only adds `isFollowing`
  to profiles.
- Counts change optimistically only for your own follow or unfollow; other people's follows show on the next
  refetch.
- "Following" turns into "Unfollow" on hover, which touch screens don't have: a tap unfollows with no confirmation.
- The count in a follow list's title comes from the profile query, so opening a list directly costs an extra
  profile request.
- The optimistic update skips the follower count when the server sends none (an older server without the new
  fields). The flag can still bounce back in that case until the server is restarted with the new code.

### Post page

- Only direct replies are listed. There's no thread context above the post (its parent chain) and no nested replies
  under each reply; the "Replying to a post" link is the only way up.
- The quote box opened by the Quote button still uses the full card style. That's deliberate, because it posts a
  new top-level post, but it's another card on a page that's busy already.

### Messages

- A new message scrolls you to the bottom even if you'd scrolled up to read older ones. A "new messages" pill would
  be kinder.
- No "new" divider at your last-read point, even though the conversation view returns `lastReadAt`. No day
  separators either.
- Message times are only in a hover tooltip (and for screen readers), so they can't be seen on touch screens.
- Sending isn't optimistic: a message appears once the server replies. A failed send keeps your text in the box and
  shows the error, with no retry button.
- Polling refetches every loaded page of history every 5 s, so a long, scrolled-back conversation costs more each
  time. Real-time replaces this.
- The nav's unread total adds up the inbox's first 100 conversations only.
- Search shows the top 10 matches only, with no "more" (the route has no pages), and the results list has no
  arrow-key navigation: Enter takes the top result, otherwise click or Tab to one.
- A direct chat opened from a profile but never used doesn't appear in the inbox (the backend hides empty direct
  chats), so the only way back is the profile's Message button.
- Groups: no removing other members and no admins (both deferred on the backend). Leaving asks for confirmation;
  deleting a message doesn't.
- Deleting a conversation from another tab leaves this tab's open copy showing until it refetches (real-time's
  `conversation:removed` would fix it), and the inbox has no delete action of its own: you open the chat first.
- `MAX_GROUP_SIZE` (20) is hard-coded in both `NewConversationPage` and `GroupSettings`, a third copy of the
  backend's limit. If they drift apart, the server's 400 still catches it.
