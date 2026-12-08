// The unread notification count for the nav badge. Polled, standing in for real-time until the socket layer exists.
// Only fetched when logged in; NotificationsPage invalidates it after marking the list read.
import { useQuery } from '@tanstack/react-query';
import { getUnreadCount } from '../../api/notifications.js';
import { useMe } from '../auth/useMe.js';

export const UNREAD_COUNT_KEY = ['notifications', 'unread-count'];

export function useUnreadCount() {
  const { data: me } = useMe();
  return useQuery({
    queryKey: UNREAD_COUNT_KEY,
    queryFn: getUnreadCount,
    select: (data) => data.count,
    enabled: Boolean(me),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
}
