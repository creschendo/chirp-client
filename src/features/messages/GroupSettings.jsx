// The settings panel for a group: rename it (or clear the name), see and add members, and leave. Any member can do
// all of these; there are no admins.
import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addParticipants, leaveConversation, renameConversation } from '../../api/messages.js';
import { errorMessage } from '../../lib/format.js';
import UserPicker from './UserPicker.jsx';

const MAX_GROUP_SIZE = 20;

export default function GroupSettings({ conversation, me, onLeft }) {
  const id = conversation.conversationId;
  const queryClient = useQueryClient();
  const [name, setName] = useState(conversation.name ?? '');
  const [adding, setAdding] = useState([]);
  const [confirmLeave, setConfirmLeave] = useState(false);

  // A rename or an add changes this conversation and its inbox row.
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['conversation', id] });
    queryClient.invalidateQueries({ queryKey: ['conversations'] });
  };

  const rename = useMutation({
    mutationFn: (newName) => renameConversation(id, newName),
    onSuccess: (updated) => {
      queryClient.setQueryData(['conversation', id], updated);
      setName(updated.name ?? '');
      refresh();
    },
  });
  const add = useMutation({
    mutationFn: () =>
      addParticipants(
        id,
        adding.map((user) => user.userId),
      ),
    onSuccess: () => {
      setAdding([]);
      refresh();
    },
  });
  const leave = useMutation({ mutationFn: () => leaveConversation(id), onSuccess: onLeft });

  const members = conversation.participants;
  const room = MAX_GROUP_SIZE - members.length;

  return (
    <Card>
      <CardContent className="flex flex-col gap-6">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            rename.mutate(name.trim() || null);
          }}
        >
          <Label htmlFor="group-name">Group name</Label>
          <div className="flex gap-2">
            <Input
              id="group-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="No name: shows the members"
            />
            <Button
              type="submit"
              variant="outline"
              disabled={rename.isPending || name.trim() === (conversation.name ?? '')}
            >
              Save
            </Button>
          </div>
          {rename.isError && <p className="text-sm text-destructive">{errorMessage(rename.error)}</p>}
        </form>

        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">
            Members ({members.length}/{MAX_GROUP_SIZE})
          </h2>
          <ul className="flex flex-col gap-1 text-sm">
            {members.map((user) => (
              <li key={user.userId}>
                <Link to={`/${user.username}`} className="no-underline hover:underline">
                  <span className="font-medium">{user.userId === me.userId ? 'You' : user.displayName}</span>{' '}
                  <span className="text-muted-foreground">@{user.username}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">Add people</h2>
          <p className="text-sm text-muted-foreground">New members only see messages sent after they join.</p>
          <UserPicker me={me} selected={adding} onChange={setAdding} exclude={members.map((user) => user.userId)} />
          {adding.length > room && (
            <p className="text-sm text-destructive">
              Only {room} more {room === 1 ? 'person fits' : 'people fit'}.
            </p>
          )}
          <div>
            <Button
              onClick={() => add.mutate()}
              disabled={adding.length === 0 || adding.length > room || add.isPending}
            >
              Add {adding.length > 1 ? `${adding.length} people` : ''}
            </Button>
          </div>
          {add.isError && <p className="text-sm text-destructive">{errorMessage(add.error)}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          {confirmLeave ? (
            <>
              <span className="text-sm">Leave this group? You'll stop getting its messages.</span>
              <Button variant="destructive" onClick={() => leave.mutate()} disabled={leave.isPending}>
                Leave
              </Button>
              <Button variant="ghost" onClick={() => setConfirmLeave(false)}>
                Cancel
              </Button>
            </>
          ) : (
            <Button variant="outline" className="text-destructive" onClick={() => setConfirmLeave(true)}>
              Leave group
            </Button>
          )}
          {leave.isError && <p className="text-sm text-destructive">{errorMessage(leave.error)}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
