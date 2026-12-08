// /conversations routes: direct and group messages. All need login; a conversation you're not in is 404.
// Conversation view: { conversationId, kind: 'direct' | 'group', name, participants (everyone, you included),
//   createdAt, lastReadAt }.
// Inbox item: { conversationId, kind, name, participants (the others), lastMessage | null, unreadCount,
//   lastActivityAt }.
// Message: { messageId, conversationId, sender | null, content (null when deleted), createdAt, deleted }.
import { api, query } from './client.js';

// { userIds: [one] } opens your direct chat with them (made if new); two or more make a group, with an optional name.
export const createConversation = (fields) => api('/conversations', { method: 'POST', body: fields });

// The inbox, most recent activity first: { items, nextCursor }. Direct chats with no messages yet are left out.
export const listConversations = (cursor, limit) => api(`/conversations${query({ cursor, limit })}`);
export const getConversation = (id) => api(`/conversations/${id}`);

// History, newest first ({ items, nextCursor }; the cursor goes further back). Only messages since you joined.
export const listMessages = (id, cursor) => api(`/conversations/${id}/messages${query({ cursor })}`);
export const sendMessage = (id, content) => api(`/conversations/${id}/messages`, { method: 'POST', body: { content } });
// Your own messages only; it stays in place as deleted, for everyone.
export const deleteMessage = (id, messageId) => api(`/conversations/${id}/messages/${messageId}`, { method: 'DELETE' });

// Everything up to now is read for you.
export const markConversationRead = (id) => api(`/conversations/${id}/read`, { method: 'PUT' });

// Groups only. Adding skips anyone already in it and returns the new participant list; new members don't see older
// messages. Leaving as the last member deletes the group. name: null clears it.
export const addParticipants = (id, userIds) =>
  api(`/conversations/${id}/participants`, { method: 'POST', body: { userIds } });
export const leaveConversation = (id) => api(`/conversations/${id}/participants/me`, { method: 'DELETE' });
export const renameConversation = (id, name) => api(`/conversations/${id}`, { method: 'PATCH', body: { name } });

// "Delete conversation" for you only: hides everything so far from you and clears your unread count. A direct chat
// leaves your inbox until a new message arrives. Other members keep their history.
export const clearConversation = (id) => api(`/conversations/${id}/clear`, { method: 'PUT' });
