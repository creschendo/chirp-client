import { describe, expect, it } from 'vitest';
import { conversationTitle, others, senderName } from './names.js';

const me = { userId: 'me', displayName: 'Me' };
const bob = { userId: 'b', displayName: 'Bob' };
const carol = { userId: 'c', displayName: 'Carol' };
const dan = { userId: 'd', displayName: 'Dan' };

describe('others', () => {
  it('leaves you out', () => {
    expect(others([me, bob, carol], me)).toEqual([bob, carol]);
  });
});

describe('conversationTitle', () => {
  it("uses a group's name when it has one", () => {
    expect(conversationTitle({ name: 'Weekend', participants: [me, bob, carol] }, me)).toBe('Weekend');
  });

  it('names the other person in a direct chat', () => {
    expect(conversationTitle({ name: null, participants: [me, bob] }, me)).toBe('Bob');
  });

  it('lists the others in an unnamed group', () => {
    expect(conversationTitle({ name: null, participants: [me, bob, carol] }, me)).toBe('Bob and Carol');
    expect(conversationTitle({ name: null, participants: [bob, me, carol, dan] }, me)).toBe('Bob, Carol and Dan');
  });

  it('says "Just you" when everyone else left', () => {
    expect(conversationTitle({ name: null, participants: [me] }, me)).toBe('Just you');
  });
});

describe('senderName', () => {
  it('is "You" for your own messages', () => {
    expect(senderName(me, me)).toBe('You');
  });

  it("is the sender's display name otherwise", () => {
    expect(senderName(bob, me)).toBe('Bob');
  });

  it('handles a deleted account', () => {
    expect(senderName(null, me)).toBe('Deleted account');
  });
});
