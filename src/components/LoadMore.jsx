// "Load more" button for useInfiniteQuery lists ({ items, nextCursor } pages).
import { Button } from '@/components/ui/button';

export default function LoadMore({ query }) {
  if (!query.hasNextPage) return null;
  return (
    <div className="flex justify-center py-2">
      <Button variant="outline" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
        {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
      </Button>
    </div>
  );
}
