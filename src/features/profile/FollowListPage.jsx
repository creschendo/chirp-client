// A user's followers or following, newest first, paginated with "Load more".
import { Link, useParams } from 'react-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { listFollows } from '../../api/follows.js';
import { errorMessage } from '../../lib/format.js';
import LoadMore from '../../components/LoadMore.jsx';

export default function FollowListPage({ list }) {
  const { username } = useParams();

  const follows = useInfiniteQuery({
    queryKey: ['follows', list, username.toLowerCase()],
    queryFn: ({ pageParam }) => listFollows(username, list, pageParam),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const users = follows.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">
          <Link to={`/${username}`} className="no-underline hover:underline">
            @{username}
          </Link>{' '}
          · {list === 'followers' ? 'Followers' : 'Following'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {follows.isPending && <p className="text-muted-foreground">Loading…</p>}
        {follows.isError && <p className="text-destructive">{errorMessage(follows.error)}</p>}
        {follows.isSuccess && users.length === 0 && <p className="text-muted-foreground">Nobody yet.</p>}
        <ul className="divide-y">
          {users.map((user) => (
            <li key={user.userId} className="py-2">
              <Link to={`/${user.username}`} className="no-underline hover:underline">
                <span className="font-semibold">{user.displayName}</span>{' '}
                <span className="text-muted-foreground">@{user.username}</span>
              </Link>
            </li>
          ))}
        </ul>
        <LoadMore query={follows} />
      </CardContent>
    </Card>
  );
}
