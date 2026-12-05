// Messages for the user: transfer offers, news, board warnings.
const MAX_MESSAGES = 80;

export function addMessage(game, { type, title, text, data = null }) {
  game.inbox = game.inbox || [];
  game.nextMessageId = (game.nextMessageId || 0) + 1;
  game.inbox.unshift({ id: game.nextMessageId, date: game.date, type, title, text, data, read: false, resolved: false });
  if (game.inbox.length > MAX_MESSAGES) game.inbox.length = MAX_MESSAGES;
}

export function unreadCount(game) {
  return (game.inbox || []).filter((message) => !message.read).length;
}
