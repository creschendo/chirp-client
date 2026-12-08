// Wraps a page that only makes sense logged in: "Loading…" while the account loads, then the page, or a redirect to
// /login when logged out. children is a function of the logged-in user: <RequireLogin>{(me) => ...}</RequireLogin>.
import { Navigate } from 'react-router';
import { useMe } from './useMe.js';

export default function RequireLogin({ children }) {
  const { data: me, isPending } = useMe();
  if (isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (!me) return <Navigate to="/login" replace />;
  return children(me);
}
