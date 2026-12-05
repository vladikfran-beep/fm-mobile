// Conversation with a player: his request and three possible answers.
import { h, toast, notifyError, emptyState } from './dom.js';
import { icon } from './icons.js';
import { getSession, persist } from '../state.js';
import { navigate } from '../router.js';
import { POSITION_SHORT, overall, ageOf, ratingBand } from '../players.js';
import { formatMoney } from '../economy.js';
import { minutesShare } from '../development.js';
import { TALKS, answerTalk } from '../talks.js';

export function renderTalk(playerId) {
  const { game } = getSession();
  const player = game.players[playerId];
  if (!player) return emptyState('squad', 'Гравця не знайдено', 'Можливо, він уже не в клубі.');
  const talk = player.talk;
  if (!talk || player.clubId !== game.userClubId) {
    return [h('button', { class: 'btn btn-ghost', onClick: () => history.back() }, icon('back', 20), 'Назад'),
      h('section', { class: 'card empty' }, h('p', { class: 'muted' }, 'Розмова вже відбулася.'),
        h('button', { class: 'btn btn-block', onClick: () => navigate(`/player/${player.id}`) }, 'Картка гравця'))];
  }
  const kind = TALKS[talk.kind];
  const club = game.clubs[game.userClubId];
  return [
    h('button', { class: 'btn btn-ghost', onClick: () => history.back() }, icon('back', 20), 'Назад'),
    h('section', { class: 'card' },
      h('div', { class: 'prospect-head' },
        h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]),
        h('span', { class: 'player-main' }, h('strong', {}, player.name),
          h('span', { class: 'muted small' }, `${ageOf(player, game.season.startYear)} р. · ${Math.round(minutesShare(club, player) * 100)}% хв · мораль ${player.morale ?? 60}`)),
        h('span', { class: `rating ${ratingBand(overall(player))}` }, overall(player))),
      h('p', {}, `💬 ${kind.text}`),
      talk.kind === 'wage' && player.contract ? h('p', { class: 'muted small' }, `Зараз: ${formatMoney(player.contract.wage)}/тиж до ${player.contract.until}`) : null),
    h('section', { class: 'card' }, h('h2', {}, 'Твоя відповідь'),
      kind.answers.map((answer) => h('button', { class: 'btn btn-block answer-btn', onClick: () => reply(game, player, answer.id) },
        h('strong', {}, answer.label), h('span', { class: 'muted small' }, answer.hint)))),
  ];
}

async function reply(game, player, answerId) {
  const result = answerTalk(game, player, answerId);
  toast(result.text);
  try { await persist(); } catch (error) { notifyError(error); }
  navigate(result.route || `/player/${player.id}`);
}
