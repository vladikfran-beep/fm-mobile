// Player comparison, FIFA-style: pick a player, open another one, compare
// ratings, attributes, value and this season's numbers side by side.
import { h, toast, emptyState } from './dom.js';
import { posText } from './common.js';
import { icon } from './icons.js';
import { clubBadge } from './theme.js';
import { getSession } from '../state.js';
import { navigate } from '../router.js';
import { overall, ageOf, attributeNames, ratingBand } from '../players.js';
import { formatMoney } from '../economy.js';
import { valueOf } from '../transfers.js';
import { potentialEstimate } from './playerCard.js';

let first = null;

export function compareButton(game, player) {
  if (!first || first === player.id || !game.players[first]) {
    return h('button', { class: 'btn btn-block', onClick: () => { first = player.id; toast('Відкрий іншого гравця й натисни «Порівняти»'); } }, '⚖️ Порівняти');
  }
  return h('button', { class: 'btn btn-block', onClick: () => navigate(`/compare/${first}/${player.id}`) }, `⚖️ Порівняти з ${game.players[first].name}`);
}

const avg = (s) => (s?.apps ? s.ratingSum / s.apps : 0);
const num = (value, digits = 0) => (digits ? value.toFixed(digits).replace('.', ',') : String(Math.round(value)));

export function renderCompare(idA, idB) {
  const { game } = getSession();
  const a = game.players[idA];
  const b = game.players[idB];
  if (!a || !b) return emptyState('squad', 'Гравців не знайдено', 'Обери гравців заново.');
  const year = game.season.startYear;
  const sameNames = a.pos === 'GK' === (b.pos === 'GK');
  return [
    h('button', { class: 'btn btn-ghost', onClick: () => history.back() }, icon('back', 20), 'Назад'),
    h('section', { class: 'card compare-head' }, head(game, a), h('span', { class: 'vs' }, 'vs'), head(game, b)),
    h('section', { class: 'card' },
      row('Рейтинг', overall(a), overall(b)),
      row('Потенціал ★', potentialEstimate(game, a) / 2, potentialEstimate(game, b) / 2, 1),
      row('Вік', ageOf(a, year), ageOf(b, year), 0, true),
      row('Вартість', valueOf(game, a), valueOf(game, b), 0, false, formatMoney),
      row('Зарплата/тиж', a.contract?.wage || 0, b.contract?.wage || 0, 0, true, formatMoney),
      row('Форма', a.form || 0, b.form || 0, 1)),
    h('section', { class: 'card' }, h('h2', {}, 'Атрибути'),
      sameNames ? attributeNames(a).map((name, i) => row(name, a.attrs[i], b.attrs[i]))
        : h('p', { class: 'muted small' }, 'Воротар і польовий гравець мають різні атрибути.')),
    h('section', { class: 'card' }, h('h2', {}, 'Цей сезон'),
      row('Матчі', a.stats.apps, b.stats.apps),
      row('Голи', a.stats.goals, b.stats.goals),
      row('Асисти', a.stats.assists, b.stats.assists),
      row('Середня оцінка', avg(a.stats), avg(b.stats), 2),
      row('Матчі за збірну', a.caps || 0, b.caps || 0)),
  ];
}

function head(game, player) {
  const club = player.clubId ? game.clubs[player.clubId] : null;
  return h('button', { class: 'compare-player', onClick: () => navigate(`/player/${player.id}`) },
    h('span', { class: `rating ${ratingBand(overall(player))}` }, overall(player)),
    h('strong', {}, player.name),
    h('span', { class: 'muted small' }, `${posText(player)} · ${ageOf(player, game.season.startYear)} р.`),
    club ? h('span', { class: 'club-line small' }, clubBadge(club, 20), club.name) : h('span', { class: 'muted small' }, 'без клубу'));
}

// One line: value A | label | value B, the better one highlighted.
function row(label, va, vb, digits = 0, lowerBetter = false, format = null) {
  const show = (v) => (format ? format(v) : num(v, digits));
  const better = va === vb ? 0 : (va > vb) !== lowerBetter ? -1 : 1;
  return h('div', { class: 'compare-row' },
    h('strong', { class: better === -1 ? 'cmp-win' : '' }, show(va)),
    h('span', { class: 'muted small' }, label),
    h('strong', { class: better === 1 ? 'cmp-win' : '' }, show(vb)));
}

