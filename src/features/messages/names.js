// How conversations and people are named in the messages screens.

// The people in a conversation other than you. Inbox items already leave you out; a conversation view doesn't.
export const others = (participants, me) => participants.filter((user) => user.userId !== me.userId);

// A group's name if it has one, else the other people: "Bob" for a direct chat, "Bob, Carol and Dan" for a group.
// A group you're alone in (everyone else left) is "Just you".
export function conversationTitle(conversation, me) {
  if (conversation.name) return conversation.name;
  const names = others(conversation.participants, me).map((user) => user.displayName);
  if (names.length === 0) return 'Just you';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

// "You", or the sender's display name; a deleted account has no sender.
export const senderName = (sender, me) =>
  !sender ? 'Deleted account' : sender.userId === me.userId ? 'You' : sender.displayName;
