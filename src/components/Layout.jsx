// Page frame: nav bar on top, the current route below, in one centered column.
import { Link, Outlet, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, Bookmark } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useMe } from '../features/auth/useMe.js';
import { useUnreadCount } from '../features/notifications/useUnreadCount.js';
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
        <Link to="/" className="mr-auto text-xl font-bold tracking-tight no-underline">
          Chirp
        </Link>
        {me ? (
          <>
            <NotificationsLink />
            <Button variant="ghost" size="icon" asChild>
              <Link to="/bookmarks" aria-label="Bookmarks" title="Bookmarks">
                <Bookmark aria-hidden="true" />
              </Link>
            </Button>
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

// Bell icon linking to /notifications, with the unread count on it (hidden at 0, capped at 99+).
function NotificationsLink() {
  const { data: count = 0 } = useUnreadCount();
  const label = count > 0 ? `Notifications (${count} unread)` : 'Notifications';
  return (
    <Button variant="ghost" size="icon" className="relative" asChild>
      <Link to="/notifications" aria-label={label} title={label}>
        <Bell aria-hidden="true" />
        {count > 0 && (
          <Badge className="absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px] tabular-nums" aria-hidden="true">
            {count > 99 ? '99+' : count}
          </Badge>
        )}
      </Link>
    </Button>
  );
}
