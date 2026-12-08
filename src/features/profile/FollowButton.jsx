// One Follow / Following toggle on someone else's profile, from the profile's isFollowing flag. Optimistic, like the
// engagement toggles: the button and the follower count change at once, and roll back if the request fails.
// "Following" reads "Unfollow" on hover, so it's clear what a click does. Logged out, it's a link to /login.
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { follow, unfollow } from '../../api/follows.js';
import { errorMessage } from '../../lib/format.js';

// profileKey: the ['profile', username] cache entry this profile came from, patched optimistically.
export default function FollowButton({ user, me, profileKey }) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    // value: the new state (true = follow, false = unfollow).
    mutationFn: (value) => (value ? follow(user.userId) : unfollow(user.userId)),
    onMutate: async (value) => {
      await queryClient.cancelQueries({ queryKey: profileKey });
      const previous = queryClient.getQueryData(profileKey);
      queryClient.setQueryData(profileKey, (profile) => {
        if (!profile || profile.isFollowing === value) return profile;
        const patched = { ...profile, isFollowing: value };
        // Only move a count that's there (an older server sends none, and undefined + 1 is NaN).
        if (typeof profile.followerCount === 'number') patched.followerCount = profile.followerCount + (value ? 1 : -1);
        return patched;
      });
      return { previous };
    },
    onError: (_err, _value, context) => {
      if (context?.previous) queryClient.setQueryData(profileKey, context.previous);
    },
    // Refetch what a follow changes: profiles (theirs, and your own following count), follower/following lists, and
    // feeds (their posts join or leave your home feed).
    onSettled: () => {
      for (const key of [['profile'], ['follows'], ['timeline']]) queryClient.invalidateQueries({ queryKey: key });
    },
  });

  if (!me) {
    return (
      <Button className="self-start" asChild>
        <Link to="/login">Follow</Link>
      </Button>
    );
  }

  const following = user.isFollowing;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant={following ? 'outline' : 'default'}
        className="group min-w-24"
        aria-pressed={following}
        aria-label={following ? `Unfollow @${user.username}` : `Follow @${user.username}`}
        disabled={mutation.isPending}
        onClick={() => mutation.mutate(!following)}
      >
        {following ? (
          <>
            <span className="group-hover:hidden">Following</span>
            <span className="hidden group-hover:inline">Unfollow</span>
          </>
        ) : (
          'Follow'
        )}
      </Button>
      {mutation.isError && <span className="text-sm text-destructive">{errorMessage(mutation.error)}</span>}
    </div>
  );
}
