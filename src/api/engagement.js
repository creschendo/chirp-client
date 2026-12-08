// Engagement routes: likes, reposts and bookmarks on a post. All need login and are idempotent: doing one twice, or
// undoing one you never did, succeeds with no change. Doing one on a missing or deleted post is 404; undoing always
// works.
import { api, query } from './client.js';

export const like = (postId) => api(`/posts/${postId}/like`, { method: 'POST' });
export const unlike = (postId) => api(`/posts/${postId}/like`, { method: 'DELETE' });

// -> { repostId, repostedAt } (201 if new, 200 if you'd already reposted it).
export const repost = (postId) => api(`/posts/${postId}/repost`, { method: 'POST' });
export const unrepost = (postId) => api(`/posts/${postId}/repost`, { method: 'DELETE' });

export const bookmark = (postId) => api(`/posts/${postId}/bookmark`, { method: 'POST' });
export const unbookmark = (postId) => api(`/posts/${postId}/bookmark`, { method: 'DELETE' });

// Lists of post views, { items, nextCursor }, newest first by when the like or bookmark happened.
// Public; logged in, your own like/repost/bookmark flags are set. Items also carry likedAt.
export const listLikes = (username, cursor) => api(`/users/${encodeURIComponent(username)}/likes${query({ cursor })}`);
// Your own bookmarks only (login). Items carry bookmarkedAt, and every one has bookmarked: true.
export const listBookmarks = (cursor) => api(`/users/me/bookmarks${query({ cursor })}`);
