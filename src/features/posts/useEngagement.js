// Like, repost and bookmark toggles for one post, with optimistic updates: the button and count change at once, on
// every cached copy of the post (it can be in several feeds, twice in one as itself and as a repost, on its own page
// and in a replies list), and roll back if the request fails.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as api from '../../api/engagement.js';

// Caches that can hold post views with engagement. Each is either one post view (['post', id]) or an infinite list
// ({ pages: [{ items, nextCursor }] }).
const POST_CACHES = ['timeline', 'post', 'replies', 'likes', 'bookmarks'];
const holdsPosts = (query) => POST_CACHES.includes(query.queryKey[0]);

// Returns data with update(engagement) applied to every view of postId in it; everything else is left as is.
function patchPost(data, postId, update) {
  const patch = (post) =>
    post.postId === postId && post.engagement ? { ...post, engagement: update(post.engagement) } : post;
  if (!data) return data;
  if (data.pages) {
    return { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map(patch) })) };
  }
  return data.postId ? patch(data) : data;
}

// The three toggles. flag is the engagement field, count the counter it moves (null for bookmarks: no public count).
const ACTIONS = {
  like: { flag: 'liked', count: 'likeCount', on: api.like, off: api.unlike },
  repost: { flag: 'reposted', count: 'repostCount', on: api.repost, off: api.unrepost },
  bookmark: { flag: 'bookmarked', count: null, on: api.bookmark, off: api.unbookmark },
};

function useToggle(postId, action, { refetch }) {
  const queryClient = useQueryClient();
  const { flag, count, on, off } = ACTIONS[action];

  return useMutation({
    // value: the new state (true = like/repost/bookmark, false = undo).
    mutationFn: (value) => (value ? on(postId) : off(postId)),
    onMutate: async (value) => {
      // Stop in-flight fetches from overwriting the optimistic change, then apply it everywhere.
      await queryClient.cancelQueries({ predicate: holdsPosts });
      const snapshot = queryClient.getQueriesData({ predicate: holdsPosts });
      queryClient.setQueriesData({ predicate: holdsPosts }, (data) =>
        patchPost(data, postId, (engagement) =>
          engagement[flag] === value
            ? engagement
            : {
                ...engagement,
                [flag]: value,
                ...(count && { [count]: engagement[count] + (value ? 1 : -1) }),
              },
        ),
      );
      return { snapshot };
    },
    // Put the caches back, then refetch: the snapshot can predate another toggle made meanwhile, so the server's
    // state is the one to trust.
    onError: (_err, _value, context) => {
      for (const [key, data] of context?.snapshot ?? []) queryClient.setQueryData(key, data);
      queryClient.invalidateQueries({ predicate: holdsPosts });
    },
    // Lists whose membership changes, not just numbers, are refetched once the server has it.
    onSettled: () => {
      for (const key of refetch) queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

// { like, repost, bookmark }: mutations; call .mutate(true | false). Reposting adds or removes an item in your
// profile feed and your followers' home feeds, so it refetches feeds; bookmarking changes your bookmarks list; liking
// changes your likes list.
export function useEngagement(postId) {
  return {
    like: useToggle(postId, 'like', { refetch: [['likes']] }),
    repost: useToggle(postId, 'repost', { refetch: [['timeline']] }),
    bookmark: useToggle(postId, 'bookmark', { refetch: [['bookmarks']] }),
  };
}
