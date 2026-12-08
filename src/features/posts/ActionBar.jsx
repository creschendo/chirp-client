// The row under a post: reply, repost, quote, like and bookmark, with counts. Monochrome: an action you've taken
// shows a filled icon and full-strength text instead of a color.
// Logged out, the counts still show and every button links to /login.
import { Link } from 'react-router';
import { Bookmark, Heart, MessageCircle, Quote, Repeat2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { errorMessage, formatCount } from '../../lib/format.js';
import { useEngagement } from './useEngagement.js';

export default function ActionBar({ post, me, trailing }) {
  const { engagement } = post;
  const { like, repost, bookmark } = useEngagement(post.postId);
  const failed = [like, repost, bookmark].find((mutation) => mutation.isError);
  const postLink = `/posts/${post.postId}`;

  // A toggle, or a link to /login when logged out.
  const toggle = (label, Icon, active, mutation, count) => {
    const content = (
      <>
        <Icon className={cn(active && 'fill-current')} aria-hidden="true" />
        {count !== undefined && <span className="min-w-[1ch] tabular-nums">{formatCount(count)}</span>}
      </>
    );
    const className = cn('text-muted-foreground', active && 'text-foreground');
    if (!me) {
      return (
        <Button variant="ghost" size="sm" className={className} asChild>
          <Link to="/login" aria-label={label}>
            {content}
          </Link>
        </Button>
      );
    }
    return (
      <Button
        variant="ghost"
        size="sm"
        className={className}
        aria-label={label}
        aria-pressed={active}
        title={label}
        disabled={mutation.isPending}
        onClick={() => mutation.mutate(!active)}
      >
        {content}
      </Button>
    );
  };

  // Replying and quoting happen on the post's page; "quote" opens its quote box straight away.
  const link = (label, Icon, count, state) => (
    <Button variant="ghost" size="sm" className="text-muted-foreground" asChild>
      <Link to={me ? postLink : '/login'} state={me ? state : undefined} aria-label={label} title={label}>
        <Icon aria-hidden="true" />
        <span className="min-w-[1ch] tabular-nums">{formatCount(count)}</span>
      </Link>
    </Button>
  );

  return (
    <footer className="mt-2 -mb-1 flex flex-col gap-1">
      <div className="-ml-2.5 flex items-center gap-1">
        {link('Reply', MessageCircle, engagement.replyCount)}
        {toggle(
          engagement.reposted ? 'Undo repost' : 'Repost',
          Repeat2,
          engagement.reposted,
          repost,
          engagement.repostCount,
        )}
        {link('Quote', Quote, engagement.quoteCount, { quote: true })}
        {toggle(engagement.liked ? 'Unlike' : 'Like', Heart, engagement.liked, like, engagement.likeCount)}
        {toggle(engagement.bookmarked ? 'Remove bookmark' : 'Bookmark', Bookmark, engagement.bookmarked, bookmark)}
        {trailing && <div className="ml-auto">{trailing}</div>}
      </div>
      {failed && <p className="text-sm text-destructive">{errorMessage(failed.error)}</p>}
    </footer>
  );
}
