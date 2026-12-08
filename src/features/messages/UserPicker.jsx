// Pick people for a new conversation or to add to a group. Type to search by username or display name (GET /users?q=,
// best matches first); with the box empty, the people you follow are offered instead. Picked people show as chips.
// selected: [{ userId, username, displayName }]; exclude: user ids that can't be picked (you, current members).
import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { searchUsers } from '../../api/users.js';
import { listFollows } from '../../api/follows.js';
import { errorMessage } from '../../lib/format.js';

// The search waits this long after the last keystroke, so typing "alice" is one request, not five.
const DEBOUNCE_MS = 250;
// With the box empty, at most this many people you follow are offered, so the list stays short; search finds the rest.
const MAX_SUGGESTIONS = 5;

function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function UserPicker({ me, selected, onChange, exclude = [] }) {
  const [text, setText] = useState('');
  const q = useDebounced(text.trim().replace(/^@/, '').trim(), DEBOUNCE_MS);
  const searching = q.length > 0;

  const results = useQuery({
    queryKey: ['user-search', q.toLowerCase()],
    queryFn: () => searchUsers(q),
    enabled: searching,
    placeholderData: keepPreviousData, // keep the last results on screen while the next ones load
    staleTime: 30_000,
  });
  // The first page of people you follow, for an empty box. Under ['follows'], so following someone refreshes it.
  const following = useQuery({
    queryKey: ['follows', 'following', me.username.toLowerCase(), 'first-page'],
    queryFn: () => listFollows(me.username, 'following', null),
    enabled: !searching,
  });

  const taken = new Set([me.userId, ...exclude, ...selected.map((user) => user.userId)]);
  const source = searching ? results : following;
  const available = (source.data?.items ?? []).filter((user) => !taken.has(user.userId));
  const options = searching ? available : available.slice(0, MAX_SUGGESTIONS);

  function pick(user) {
    if (taken.has(user.userId)) return;
    onChange([...selected, { userId: user.userId, username: user.username, displayName: user.displayName }]);
    setText('');
  }

  return (
    <div className="flex flex-col gap-3">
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

      {/* Enter picks the top result rather than submitting the page's form. */}
      <Input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            if (searching && options[0]) pick(options[0]);
          }
        }}
        placeholder="Search people"
        aria-label="Search people"
        autoComplete="off"
      />

      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">{searching ? 'Results' : 'People you follow'}</p>
        {source.isError && <p className="text-sm text-destructive">{errorMessage(source.error)}</p>}
        {source.isPending && source.fetchStatus !== 'idle' && (
          <p className="text-sm text-muted-foreground">Searching…</p>
        )}
        {source.isSuccess && options.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {searching ? `No one else matches “${q}”.` : 'Search for someone above.'}
          </p>
        )}
        {options.length > 0 && (
          <ul className="flex flex-col">
            {options.map((user) => (
              <li key={user.userId}>
                <button
                  type="button"
                  onClick={() => pick(user)}
                  className="flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                >
                  <span className="truncate font-medium">{user.displayName}</span>
                  <span className="truncate text-sm text-muted-foreground">@{user.username}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
