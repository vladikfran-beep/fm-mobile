// Messages: offers for the user's players (with actions), news, board.
import { navigate } from '../router.js';
import { h, toast, notifyError, setChildren } from './dom.js';
import { getSession, persist } from '../state.js';
import { respondToOffer } from '../transfers.js';
import { createRng } from '../rng.js';
import { formatDate } from '../season/dates.js';
import { acceptMidJob } from '../jobs.js';

export function renderInbox(type = null) {
  const { game } = getSession();
  const messages = (game.inbox || []).filter((message) => !type || message.type === type);
  for (const message of messages) if (message.type !== 'offer') message.read = true;
  if (!messages.length) return h('p', { class: 'muted center' }, type === 'offer' ? 'Пропозицій за твоїх гравців поки немає' : 'Повідомлень немає');
  const root = h('div', {});
  const paint = () => setChildren(root, ...messages.map((message) => messageCard(game, message, paint)));
  paint();
  return root;
}

function messageCard(game, message, paint) {
  const icon = { offer: '💰', news: '📰', board: '🏛️', season: '🏆', job: '📨', contract: '📝', academy: '🎓', talk: '💬', deadline: '⏰' }[message.type] || '✉️';
  return h('section', { class: message.read ? 'card message' : 'card message unread' },
    h('p', { class: 'muted small' }, `${icon} ${formatDate(message.date, true)}`),
    h('strong', {}, message.title),
    h('p', {}, message.text),
    message.type === 'offer' && !message.resolved ? h('div', { class: 'btn-row' },
      h('button', { class: 'btn btn-primary', onClick: () => respond(game, message, 'accept', paint) }, 'Продати'),
      h('button', { class: 'btn', onClick: () => respond(game, message, 'counter', paint) }, '+20%'),
      h('button', { class: 'btn', onClick: () => respond(game, message, 'sellon', paint) }, '−10% +15% перепр.'),
      h('button', { class: 'btn btn-danger', onClick: () => respond(game, message, 'reject', paint) }, 'Ні'),
    ) : null,
    message.type === 'job' && message.data?.mid && !message.resolved ? h('div', { class: 'btn-row' },
      h('button', { class: 'btn btn-primary', onClick: () => takeJob(game, message) }, 'Прийняти'),
      h('button', { class: 'btn btn-danger', onClick: () => declineJob(message, paint) }, 'Відмовитися'),
    ) : null,
    message.data?.route ? h('button', { class: 'btn btn-block', onClick: () => navigate(message.data.route) },
      message.type === 'talk' && !message.resolved ? 'Поговорити' : 'Відкрити') : null,
  );
}

async function takeJob(game, message) {
  if (!acceptMidJob(game, message)) return;
  try { await persist(); } catch (error) { notifyError(error); }
  toast(`Ти новий тренер: ${game.clubs[game.userClubId].name}`);
  navigate('/club');
}

async function declineJob(message, paint) {
  message.resolved = true;
  paint();
  try { await persist(); } catch (error) { notifyError(error); }
}

const RESULT_TEXT = {
  sold: 'Гравця продано', rejected: 'Пропозицію відхилено', walked: 'Клуб відмовився від торгу',
  countered: 'Клуб погодився на нову суму — тепер можна продати', expired: 'Пропозиція вже неактуальна',
};

async function respond(game, message, action, paint) {
  const rng = createRng(`${game.careerId}-reply-${message.id}-${action}`);
  const result = respondToOffer(game, message, action, rng);
  toast(RESULT_TEXT[result.status] || result.status);
  paint();
  try { await persist(); } catch (error) { notifyError(error); }
}
