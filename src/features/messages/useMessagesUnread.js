// The unread message total for the nav badge: the sum of the inbox's unreadCount over its first 100 conversations
// (the most recently active, so in practice all unread ones). Polled until real-time exists. Cached under
// ['conversations', ...], so anything that invalidates ['conversations'] (reading, sending) refreshes it too.
import { useQuery } from '@tanstack/react-query';
import { listConversations } from '../../api/messages.js';
import { useMe } from '../auth/useMe.js';

export function useMessagesUnread() {
  const { data: me } = useMe();
  return useQuery({
    queryKey: ['conversations', 'unread-total'],
    queryFn: () => listConversations(null, 100),
    select: (page) => page.items.reduce((sum, item) => sum + item.unreadCount, 0),
    enabled: Boolean(me),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
}
