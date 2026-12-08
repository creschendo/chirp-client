// "Message" on someone's profile: opens your direct chat with them, creating it if you've never talked (the server
// returns the existing one otherwise), then goes to it.
import { useNavigate } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createConversation } from '../../api/messages.js';
import { errorMessage } from '../../lib/format.js';

export default function MessageButton({ user }) {
  const navigate = useNavigate();
  const open = useMutation({
    mutationFn: () => createConversation({ userIds: [user.userId] }),
    onSuccess: (conversation) => navigate(`/messages/${conversation.conversationId}`),
  });

  return (
    <>
      <Button
        variant="outline"
        size="icon"
        aria-label={`Message @${user.username}`}
        title="Message"
        onClick={() => open.mutate()}
        disabled={open.isPending}
      >
        <MessageSquare aria-hidden="true" />
      </Button>
      {open.isError && <span className="text-sm text-destructive">{errorMessage(open.error)}</span>}
    </>
  );
}
