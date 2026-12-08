// /notifications routes. All need login.
import { api, query } from './client.js';

// -> { items, nextCursor }, newest first. Items: { notificationId, type, actor, post, createdAt, read }.
export const listNotifications = (cursor) => api(`/notifications${query({ cursor })}`);

// -> { count }: notifications newer than your read-up-to time.
export const getUnreadCount = () => api('/notifications/unread-count');

// Marks everything at or before upTo (an ISO time) as read. Never moves backward, so repeating it is harmless.
export const markRead = (upTo) => api('/notifications/read', { method: 'PUT', body: { upTo } });
