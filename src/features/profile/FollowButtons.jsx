// The API doesn't say yet whether you follow someone (no "isFollowing" flag on profiles), so this offers both
// actions. Both are idempotent on the server. TODO: a single toggle once profiles include the flag.
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { follow, unfollow } from '../../api/follows.js';
import { errorMessage } from '../../lib/format.js';

export default function FollowButtons({ userId }) {
  const [status, setStatus] = useState(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (action) => (action === 'follow' ? follow(userId) : unfollow(userId)),
    onSuccess: (_, action) => {
      setStatus(action === 'follow' ? 'Following' : 'Not following');
      queryClient.invalidateQueries({ queryKey: ['follows'] });
      queryClient.invalidateQueries({ queryKey: ['timeline'] }); // their posts join or leave the home feed
    },
  });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={() => mutation.mutate('follow')} disabled={mutation.isPending}>
        Follow
      </Button>
      <Button variant="outline" onClick={() => mutation.mutate('unfollow')} disabled={mutation.isPending}>
        Unfollow
      </Button>
      {status && <span className="text-sm text-muted-foreground">{status}</span>}
      {mutation.isError && <span className="text-sm text-destructive">{errorMessage(mutation.error)}</span>}
    </div>
  );
}
