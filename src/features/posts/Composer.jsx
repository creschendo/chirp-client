// Text box for a new post, a reply (parentPostId) or a quote (quotedPostId).
// inline: no card of its own, a smaller box and button, for sitting inside something else (the reply strip on a post's
// page). The character count only shows once you've typed.
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { createPost } from '../../api/posts.js';
import { errorMessage } from '../../lib/format.js';

const MAX_LENGTH = 280;

export default function Composer({
  parentPostId,
  quotedPostId,
  placeholder = "What's happening?",
  submitLabel = 'Post',
  inline = false,
  onPosted,
}) {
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

  const form = (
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
        aria-label={placeholder}
        className={inline ? 'min-h-12 bg-background' : 'min-h-20'}
      />
      <div className="flex items-center justify-between gap-3">
        <span className={cn('text-sm', length > MAX_LENGTH ? 'text-destructive' : 'text-muted-foreground')}>
          {(!inline || length > 0) && `${length}/${MAX_LENGTH}`}
        </span>
        <Button
          type="submit"
          size={inline ? 'sm' : 'default'}
          disabled={mutation.isPending || length === 0 || length > MAX_LENGTH}
        >
          {submitLabel}
        </Button>
      </div>
      {mutation.isError && <p className="text-sm text-destructive">{errorMessage(mutation.error)}</p>}
    </form>
  );

  if (inline) return form;
  return (
    <Card>
      <CardContent>{form}</CardContent>
    </Card>
  );
}
