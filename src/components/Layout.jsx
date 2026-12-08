// Page frame: nav bar on top, the current route below, in one centered column.
import { Link, Outlet, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, Bird, Bookmark, MessageSquare } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useMe } from '../features/auth/useMe.js';
import { useUnreadCount } from '../features/notifications/useUnreadCount.js';
import { useMessagesUnread } from '../features/messages/useMessagesUnread.js';
import { logout } from '../api/auth.js';

export default function Layout() {
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    queryClient.clear(); // drop everything cached for this user
    navigate('/login');
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-12">
      <nav className="flex items-center gap-2 py-4">
        <Link to="/" className="mr-auto flex items-center gap-2 text-xl font-bold tracking-tight no-underline">
          <Bird className="size-6" aria-hidden="true" />
          Chirp
        </Link>
        {me ? (
          <>
            <NotificationsLink />
            <MessagesLink />
            <IconLink to="/bookmarks" label="Bookmarks" Icon={Bookmark} />
            <Button variant="ghost" asChild>
              <Link to={`/${me.username}`}>@{me.username}</Link>
            </Button>
            <Button variant="outline" onClick={handleLogout}>
              Log out
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" asChild>
              <Link to="/login">Log in</Link>
            </Button>
            <Button asChild>
              <Link to="/register">Sign up</Link>
            </Button>
          </>
        )}
      </nav>
      <main className="flex flex-col gap-3">
        <Outlet />
      </main>
    </div>
  );
}

function NotificationsLink() {
  const { data: count = 0 } = useUnreadCount();
  return <IconLink to="/notifications" label="Notifications" Icon={Bell} count={count} />;
}

function MessagesLink() {
  const { data: count = 0 } = useMessagesUnread();
  return <IconLink to="/messages" label="Messages" Icon={MessageSquare} count={count} />;
}

// An icon button linking to a page, with an unread count on it (hidden at 0, capped at 99+). The count is in the
// accessible name, since the badge itself is hidden from screen readers.
function IconLink({ to, label, Icon, count = 0 }) {
  const name = count > 0 ? `${label} (${count} unread)` : label;
  return (
    <Button variant="ghost" size="icon" className="relative" asChild>
      <Link to={to} aria-label={name} title={name}>
        <Icon aria-hidden="true" />
        {count > 0 && (
          <Badge className="absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px] tabular-nums" aria-hidden="true">
            {count > 99 ? '99+' : count}
          </Badge>
        )}
      </Link>
    </Button>
  );
}
