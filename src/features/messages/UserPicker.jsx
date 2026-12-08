// Pick people for a new conversation or to add to a group. There's no user search route yet, so: type a username and
// add it (looked up with GET /users/:username), or click one of the people you follow. Picked people show as chips.
// selected: [{ userId, username, displayName }]; exclude: user ids that can't be picked (you, current members).
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getProfile } from '../../api/users.js';
import { listFollows } from '../../api/follows.js';
import { errorMessage } from '../../lib/format.js';

export default function UserPicker({ me, selected, onChange, exclude = [] }) {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState('');
  const [error, setError] = useState(null);
  const [looking, setLooking] = useState(false);

  // The first page of people you follow, as quick picks. Under ['follows'], so following someone refreshes it.
  const following = useQuery({
    queryKey: ['follows', 'following', me.username.toLowerCase(), 'first-page'],
    queryFn: () => listFollows(me.username, 'following', null),
  });

  const taken = new Set([...exclude, ...selected.map((user) => user.userId)]);
  const add = (user) => {
    if (!taken.has(user.userId)) {
      onChange([...selected, { userId: user.userId, username: user.username, displayName: user.displayName }]);
    }
  };

  async function addByUsername(event) {
    event.preventDefault();
    const name = username.trim().replace(/^@/, '');
    if (!name) return;
    setLooking(true);
    setError(null);
    try {
      const user = await queryClient.fetchQuery({
        queryKey: ['profile', name.toLowerCase()],
        queryFn: () => getProfile(name),
      });
      if (user.userId === me.userId) setError("That's you.");
      else if (taken.has(user.userId)) setError(`@${user.username} is already in.`);
      else {
        add(user);
        setUsername('');
      }
    } catch (err) {
      setError(err.status === 404 ? `No user @${name}.` : errorMessage(err));
    } finally {
      setLooking(false);
    }
  }

  const suggestions = (following.data?.items ?? []).filter((user) => !taken.has(user.userId));

  return (
    <div className="flex flex-col gap-3">
      {/* A div, not a nested <form>: this sits inside the page's own form. Enter in the box still adds. */}
      <div className="flex gap-2">
        <Input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && addByUsername(event)}
          placeholder="Username"
          aria-label="Add by username"
        />
        <Button type="button" variant="outline" onClick={addByUsername} disabled={looking || !username.trim()}>
          Add
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Picked">
          {selected.map((user) => (
            <li key={user.userId} className="flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-3 text-sm">
              {user.displayName} <span className="text-muted-foreground">@{user.username}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-6 rounded-full"
                aria-label={`Remove @${user.username}`}
                onClick={() => onChange(selected.filter((picked) => picked.userId !== user.userId))}
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {suggestions.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">People you follow</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((user) => (
              <Button key={user.userId} type="button" variant="outline" size="sm" onClick={() => add(user)}>
                {user.displayName}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
