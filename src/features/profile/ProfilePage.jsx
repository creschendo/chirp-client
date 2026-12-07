import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { getProfile } from '../../api/users.js';
import { getProfileTimeline } from '../../api/timeline.js';
import Feed from '../timeline/Feed.jsx';
import { useMe } from '../auth/useMe.js';
import { errorMessage, formatTime } from '../../lib/format.js';
import EditProfileForm from './EditProfileForm.jsx';
import FollowButtons from './FollowButtons.jsx';

export default function ProfilePage() {
  const { username } = useParams();
  const { data: me } = useMe();
  const profile = useQuery({ queryKey: ['profile', username.toLowerCase()], queryFn: () => getProfile(username) });

  if (profile.isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (profile.isError) return <p className="text-destructive">{errorMessage(profile.error)}</p>;

  const user = profile.data;
  const isMe = me && me.userId === user.userId;

  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-2">
          <div>
            <h1 className="text-2xl font-bold">{user.displayName}</h1>
            <p className="text-muted-foreground">@{user.username}</p>
          </div>
          {user.bio && <p>{user.bio}</p>}
          <p className="text-sm text-muted-foreground">Joined {formatTime(user.createdAt)}</p>
          <p className="flex gap-4 text-sm">
            <Link to={`/${user.username}/followers`} className="no-underline hover:underline">
              Followers
            </Link>
            <Link to={`/${user.username}/following`} className="no-underline hover:underline">
              Following
            </Link>
          </p>
          {me && !isMe && <FollowButtons userId={user.userId} />}
        </CardContent>
      </Card>

      {isMe && <EditProfileForm me={me} />}

      <h2 className="mt-2 text-lg font-semibold">Posts</h2>
      <Feed
        queryKey={['timeline', 'profile', user.username.toLowerCase()]}
        fetchPage={(cursor) => getProfileTimeline(user.username, cursor)}
        emptyText="No posts yet."
      />
    </>
  );
}
