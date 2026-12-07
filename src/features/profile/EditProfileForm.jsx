// Edit your own display name and bio (PATCH /users/me).
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { updateMe } from '../../api/users.js';
import { errorMessage } from '../../lib/format.js';

export default function EditProfileForm({ me }) {
  const [displayName, setDisplayName] = useState(me.displayName);
  const [bio, setBio] = useState(me.bio ?? '');
  const queryClient = useQueryClient();

  const mutation = useMutation({
    // An empty bio box clears the bio.
    mutationFn: () => updateMe({ displayName, bio: bio.trim() ? bio : null }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['me'], updated);
      queryClient.invalidateQueries({ queryKey: ['profile', updated.username.toLowerCase()] });
      // Posts show the author's display name, so cached posts and feeds are stale too.
      queryClient.invalidateQueries({ predicate: (q) => ['post', 'replies', 'timeline'].includes(q.queryKey[0]) });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Edit profile</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate();
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="displayName">Display name</Label>
            <Input id="displayName" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="Up to 160 characters"
            />
          </div>
          {mutation.isError && <p className="text-sm text-destructive">{errorMessage(mutation.error)}</p>}
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={mutation.isPending}>
              Save
            </Button>
            {mutation.isSuccess && <span className="text-sm text-muted-foreground">Saved.</span>}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
