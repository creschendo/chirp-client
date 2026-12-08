// /messages/new: pick one person for a direct chat (opens the existing one if you've talked before), or several for a
// group with an optional name.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createConversation } from '../../api/messages.js';
import RequireLogin from '../auth/RequireLogin.jsx';
import { errorMessage } from '../../lib/format.js';
import UserPicker from './UserPicker.jsx';

const MAX_GROUP_SIZE = 20; // you plus 19

export default function NewConversationPage() {
  return <RequireLogin>{(me) => <NewConversation me={me} />}</RequireLogin>;
}

function NewConversation({ me }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [people, setPeople] = useState([]);
  const [name, setName] = useState('');
  const isGroup = people.length > 1;

  const create = useMutation({
    mutationFn: () =>
      createConversation({
        userIds: people.map((user) => user.userId),
        ...(isGroup && name.trim() && { name: name.trim() }),
      }),
    onSuccess: (conversation) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      navigate(`/messages/${conversation.conversationId}`);
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">New message</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate();
          }}
        >
          <UserPicker me={me} selected={people} onChange={setPeople} exclude={[me.userId]} />
          {isGroup && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="group-name">Group name (optional)</Label>
              <Input id="group-name" value={name} onChange={(event) => setName(event.target.value)} />
            </div>
          )}
          {people.length >= MAX_GROUP_SIZE && (
            <p className="text-sm text-destructive">A group can have at most {MAX_GROUP_SIZE} people, you included.</p>
          )}
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={people.length === 0 || people.length >= MAX_GROUP_SIZE || create.isPending}>
              {isGroup ? 'Create group' : 'Open chat'}
            </Button>
            <span className="text-sm text-muted-foreground">
              {people.length === 0
                ? 'Pick one person, or several for a group.'
                : isGroup
                  ? 'A new group.'
                  : 'A direct chat.'}
            </span>
          </div>
          {create.isError && <p className="text-sm text-destructive">{errorMessage(create.error)}</p>}
        </form>
      </CardContent>
    </Card>
  );
}
