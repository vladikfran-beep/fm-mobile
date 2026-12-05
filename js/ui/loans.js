// Squad → Оренди: players on loan at the user's club and the user's players
// out on loan, who pays their wages and how the loan is going.
import { h, toast, notifyError } from './dom.js';
import { clubBadge } from './theme.js';
import { getSession, persist, userClub } from '../state.js';
import { navigate } from '../router.js';
import { POSITION_SHORT, overall } from '../players.js';
import { formatMoney, transferWindowOpen } from '../economy.js';
import { userLoans, loanStats, loanWage, recallLoan } from '../loans.js';
import { doBuyOption } from './playerCard.js';
import { plural } from '../format.js';

function loanNumbers(player) {
  const s = loanStats(player);
  if (!s.apps) return 'ще не грав';
  const parts = [`${s.apps} ${plural(s.apps, ['матч', 'матчі', 'матчів'])}`];
  if (s.goals) parts.push(`${s.goals} ${plural(s.goals, ['гол', 'голи', 'голів'])}`);
  if (s.assists) parts.push(`${s.assists} пас.`);
  parts.push(`оцінка ${s.rating.toFixed(2).replace('.', ',')}`);
  return parts.join(' · ');
}

function growthTag(player) {
  const { growth } = loanStats(player);
  if (!growth) return null;
  return h('span', { class: growth > 0 ? 'loan-growth up' : 'loan-growth down' }, `${growth > 0 ? '+' : ''}${growth}`);
}

function recall(game, player) {
  const result = recallLoan(game, player.id);
  if (result.status !== 'recalled') { toast('Повернути можна лише у трансферне вікно'); return; }
  toast(`${player.name} повернувся з ${game.clubs[result.clubId].name}`);
  persist().catch(notifyError);
  navigate('/squad/loans');
}

// `other` is the club on the other side of the loan; `payer` pays the wage.
function loanRow(game, player, { other, payer, action }) {
  const mine = payer.id === game.userClubId;
  return h('div', { class: 'loan-row' },
    h('button', { class: 'loan-main', onClick: () => navigate(`/player/${player.id}`) },
      clubBadge(other, 32),
      h('span', { class: 'player-main' },
        h('strong', {}, player.name),
        h('span', { class: 'muted small' }, h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]), ` ${overall(player)} `, growthTag(player),
          ` · ${other.short} · до літа ${player.loan.until}`),
        h('span', { class: 'small' }, `${formatMoney(loanWage(player))}/тиж · `, h('span', { class: mine ? 'loan-pay mine' : 'loan-pay' }, mine ? 'платиш ти' : `платить ${payer.short}`)),
        h('span', { class: 'muted small' }, loanNumbers(player)))),
    action);
}

function loanCard(title, players, rows, empty) {
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, `${title} · ${players.length}`),
    players.length ? rows : h('p', { class: 'muted small card-note' }, empty));
}

export function renderLoans() {
  const { game } = getSession();
  const club = userClub(game);
  const { inbound, outbound } = userLoans(game);
  const open = transferWindowOpen(game.date);
  const sum = (list) => list.reduce((total, player) => total + loanWage(player), 0);
  return [
    h('section', { class: 'card info-list' },
      h('div', { class: 'info-row' }, h('span', {}, 'Ти платиш за орендованих'), h('strong', {}, `${formatMoney(sum(inbound))}/тиж`)),
      h('div', { class: 'info-row' }, h('span', {}, 'За твоїх платять інші'), h('strong', { class: 'good' }, `${formatMoney(sum(outbound))}/тиж`)),
      h('p', { class: 'muted small' }, 'Зарплату гравця в оренді повністю платить клуб, за який він грає. Оренди завершуються в кінці сезону; своїх гравців можна повернути раніше, коли відкрите трансферне вікно.')),
    loanCard('Взяті в оренду', inbound, inbound.map((player) => loanRow(game, player, {
      other: game.clubs[player.loan.from], payer: club,
      action: player.loan.option ? h('button', { class: 'btn-inline loan-btn', onClick: () => doBuyOption(game, player) }, `Викуп ${formatMoney(player.loan.option)}`) : null,
    })), 'Нікого не взято. На ринку відкрий гравця й обери «Оренда» — зарплату платитимеш ти.'),
    loanCard('Віддані в оренду', outbound, outbound.map((player) => loanRow(game, player, {
      other: game.clubs[player.clubId], payer: game.clubs[player.clubId],
      action: open ? h('button', { class: 'btn-inline loan-btn', onClick: () => recall(game, player) }, 'Повернути') : null,
    })), 'Нікого не віддано. Віддати гравця можна з його картки, коли відкрите трансферне вікно.'),
  ];
}
