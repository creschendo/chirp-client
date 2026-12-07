// Text box for a new post, a reply (parentPostId) or a quote (quotedPostId).
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { createPost } from '../../api/posts.js';
import { errorMessage } from '../../lib/format.js';

const MAX_LENGTH = 280;

export default function Composer({ parentPostId, quotedPostId, placeholder = "What's happening?", onPosted }) {
  const [content, setContent] = useState('');
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => createPost({ content, parentPostId, quotedPostId }),
    onSuccess: (post) => {
      setContent('');
      // New originals and quotes appear in feeds (replies don't, but refetching is harmless).
      queryClient.invalidateQueries({ queryKey: ['timeline'] });
      onPosted?.(post);
    },
  });

  const length = content.trim().length;

  return (
    <Card>
      <CardContent>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate();
          }}
        >
          <Textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder={placeholder}
            className="min-h-20"
          />
          <div className="flex items-center justify-between gap-3">
            <span className={cn('text-sm', length > MAX_LENGTH ? 'text-destructive' : 'text-muted-foreground')}>
              {length}/{MAX_LENGTH}
            </span>
            <Button type="submit" disabled={mutation.isPending || length === 0 || length > MAX_LENGTH}>
              Post
            </Button>
          </div>
          {mutation.isError && <p className="text-sm text-destructive">{errorMessage(mutation.error)}</p>}
        </form>
      </CardContent>
    </Card>
  );
}
