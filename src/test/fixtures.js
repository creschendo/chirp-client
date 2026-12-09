// Builders for API-shaped objects. Each call gets fresh ids; pass fields to override.
let next = 0;
const id = (prefix) => `${prefix}-${++next}`;

export function makeUser(fields = {}) {
  const userId = fields.userId ?? id('user');
  const username = fields.username ?? userId.replace('-', '');
  return { userId, username, displayName: username[0].toUpperCase() + username.slice(1), ...fields };
}

export function makePost(fields = {}) {
  return {
    postId: id('post'),
    author: makeUser(),
    content: 'Hello world',
    createdAt: '2026-03-01T10:00:00.000Z',
    parentPostId: null,
    quotedPostId: null,
    quotedPost: null,
    deleted: false,
    repost: null,
    ...fields,
    engagement: {
      replyCount: 0,
      repostCount: 0,
      quoteCount: 0,
      likeCount: 0,
      liked: false,
      reposted: false,
      bookmarked: false,
      ...fields.engagement,
    },
  };
}

// One page of an infinite list, as it sits in the cache.
export const pages = (...lists) => ({
  pages: lists.map((items) => ({ items, nextCursor: null })),
  pageParams: lists.map((_, i) => (i === 0 ? null : `c${i}`)),
});
