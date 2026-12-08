// A user's profile: the header card, your edit form if it's you, then a Posts / Likes tab pair. Each tab is its own URL
// (/:username and /:username/likes), so it survives a reload and can be linked to; the tabs are links, not buttons.
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { getProfile } from '../../api/users.js';
import { getProfileTimeline } from '../../api/timeline.js';
import { listLikes } from '../../api/engagement.js';
import Feed from '../timeline/Feed.jsx';
import { useMe } from '../auth/useMe.js';
import { errorMessage, formatTime } from '../../lib/format.js';
import EditProfileForm from './EditProfileForm.jsx';
import FollowButton from './FollowButton.jsx';
import MessageButton from '../messages/MessageButton.jsx';

// tab: 'posts' or 'likes', set by the route.
export default function ProfilePage({ tab = 'posts' }) {
  const { username } = useParams();
  const { data: me } = useMe();
  const profileKey = ['profile', username.toLowerCase()];
  const profile = useQuery({ queryKey: profileKey, queryFn: () => getProfile(username) });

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
            <Link to={`/${user.username}/following`} className="text-muted-foreground no-underline hover:underline">
              <span className="font-semibold text-foreground tabular-nums">{user.followingCount}</span> Following
            </Link>
            <Link to={`/${user.username}/followers`} className="text-muted-foreground no-underline hover:underline">
              <span className="font-semibold text-foreground tabular-nums">{user.followerCount}</span>{' '}
              {user.followerCount === 1 ? 'Follower' : 'Followers'}
            </Link>
          </p>
          {!isMe && (
            <div className="flex flex-wrap items-center gap-2">
              <FollowButton user={user} me={me} profileKey={profileKey} />
              {me && <MessageButton user={user} />}
            </div>
          )}
        </CardContent>
      </Card>

      {isMe && <EditProfileForm me={me} />}

      <ProfileTabs username={user.username} tab={tab} />
      {tab === 'likes' ? (
        <Feed
          key="likes"
          queryKey={['likes', user.username.toLowerCase()]}
          fetchPage={(cursor) => listLikes(user.username, cursor)}
          emptyText="No likes yet."
        />
      ) : (
        <Feed
          key="posts"
          queryKey={['timeline', 'profile', user.username.toLowerCase()]}
          fetchPage={(cursor) => getProfileTimeline(user.username, cursor)}
          emptyText="No posts yet."
        />
      )}
    </>
  );
}

const TABS = [
  { tab: 'posts', label: 'Posts', path: '' },
  { tab: 'likes', label: 'Likes', path: '/likes' },
];

// An underlined tab row: the current tab in full-strength text with a bar under it, the other muted.
function ProfileTabs({ username, tab }) {
  return (
    <nav aria-label="Profile sections" className="mt-2 flex gap-6 border-b">
      {TABS.map((item) => {
        const current = item.tab === tab;
        return (
          <Link
            key={item.tab}
            to={`/${username}${item.path}`}
            aria-current={current ? 'page' : undefined}
            className={cn(
              '-mb-px border-b-2 pb-2 font-medium no-underline',
              current
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
