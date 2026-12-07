// Page frame: nav bar on top, the current route below, in one centered column.
import { Link, Outlet, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useMe } from '../features/auth/useMe.js';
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
