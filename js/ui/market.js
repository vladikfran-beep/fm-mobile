// Transfer market tab: search, negotiations, incoming offers, free agents, contracts.
import { h, setChildren } from './dom.js';
import { getSession, userClub } from '../state.js';
import { navigate } from '../router.js';
import { overall, ageOf, POSITION_SHORT, ratingBand } from '../players.js';
import { formatMoney, transferWindowOpen } from '../economy.js';
import { valueOf } from '../transfers.js';
import { nationFlag } from '../../data/nations.js';
import { renderInbox } from './inboxView.js';
import { scoutView } from './scouting.js';
import { daysToDeadline } from '../deadline.js';
import { REGIONS } from '../scouting.js';
import { formatDate } from '../season/dates.js';

const SECTIONS = [['', 'Пошук'], ['deals', 'Переговори'], ['offers', 'Вхідні'], ['free', 'Вільні агенти'], ['scout', 'Скаутинг'], ['news', 'Трансфери']];
const POSITION_FILTERS = [['all', 'Усі', null], ['gk', 'ВР', ['GK']], ['def', 'Захист', ['CB', 'RB', 'LB']], ['mid', 'Півзахист', ['DM', 'CM', 'AM']], ['att', 'Атака', ['RW', 'LW', 'ST']]];
const PRICE_FILTERS = [[0, 'Будь-яка ціна'], [1e6, 'до €1 млн'], [5e6, 'до €5 млн'], [20e6, 'до €20 млн'], [50e6, 'до €50 млн']];
const RATING_FILTERS = [[0, 'Будь-який рейтинг'], [60, '60+'], [65, '65+'], [70, '70+'], [75, '75+'], [80, '80+']];
const SCOPE_FILTERS = [['league', 'Моя ліга'], ['country', 'Моя країна'], ['all', 'Уся Європа'], ['scout', 'Регіон скаута']];
const AGE_FILTERS = [[99, 'Будь-який вік'], [21, 'до 21'], [25, 'до 25'], [29, 'до 29']];
const MAX_RESULTS = 40;

const filters = { pos: 'all', price: 0, rating: 0, scope: 'all', age: 99, name: '' };

// Case- and accent-insensitive: "odegaard" finds Ødegaard, "jovic" — Jović.
export const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ø/gi, 'o').replace(/æ/gi, 'ae').replace(/ß/g, 'ss').toLowerCase();

export function renderMarket(section = '') {
  const { game } = getSession();
  if (section === 'contracts') { navigate('/squad/contracts'); return h('div', {}); }
  const content = { deals: dealsList, offers: () => renderInbox('offer'), free: freeAgents, scout: scoutView, news: transferNews }[section] || searchView;
  return [
    windowBanner(game),
    h('div', { class: 'chip-row' }, SECTIONS.map(([id, label]) => h('button', {
      class: (section || '') === id ? 'chip selected' : 'chip',
      onClick: () => navigate(id ? `/market/${id}` : '/market'),
    }, label))),
    content(game),
  ];
}

function windowBanner(game) {
  const club = userClub(game);
  const open = transferWindowOpen(game.date);
  const deadline = open ? daysToDeadline(game) : null;
  return h('section', { class: 'card market-banner' },
    h('strong', { class: deadline !== null ? 'warn' : '' }, deadline === 0 ? '⏰ Сьогодні дедлайн!' : deadline !== null ? `⏰ Дедлайн через ${deadline} дн.` : open ? 'Трансферне вікно відкрите' : 'Трансферне вікно закрите'),
    h('span', { class: 'muted small' }, open ? 'Літнє — до 1 вересня, зимове — січень' : 'Вільних агентів можна підписувати будь-коли'),
    h('span', { class: 'small' }, `Бюджет: ${formatMoney(club.finance.transferBudget)} · баланс ${formatMoney(club.finance.balance)}`),
  );
}

function select(options, value, onChange, label) {
  return h('select', { class: 'select', 'aria-label': label, onChange: (event) => onChange(event.target.value) },
    options.map(([id, text]) => h('option', { value: id, selected: String(id) === String(value) }, text)));
}

function searchView(game) {
  const root = h('div', {});
  const results = h('div', {});
  const refresh = () => setChildren(results, playerList(game, search(game), 'Нікого не знайдено — послаб фільтри'));
  const nameInput = h('input', { class: 'input', type: 'search', placeholder: 'Пошук за ім\'ям (від 2 літер)', value: filters.name, 'aria-label': 'Пошук за ім\'ям',
    onInput: (event) => { filters.name = event.target.value; refresh(); } });
  const paint = () => { setChildren(root,
    nameInput,
    h('div', { class: 'chip-row' }, POSITION_FILTERS.map(([id, label]) => h('button', {
      class: filters.pos === id ? 'chip selected' : 'chip',
      onClick: () => { filters.pos = id; paint(); },
    }, label))),
    h('div', { class: 'filter-grid' },
      select(SCOPE_FILTERS, filters.scope, (v) => { filters.scope = v; paint(); }, 'Де шукати'),
      select(PRICE_FILTERS, filters.price, (v) => { filters.price = Number(v); paint(); }, 'Ціна'),
      select(RATING_FILTERS, filters.rating, (v) => { filters.rating = Number(v); paint(); }, 'Рейтинг'),
      select(AGE_FILTERS, filters.age, (v) => { filters.age = Number(v); paint(); }, 'Вік'),
    ),
    results,
  ); refresh(); };
  paint();
  return root;
}

function search(game) {
  const club = userClub(game);
  const positions = POSITION_FILTERS.find(([id]) => id === filters.pos)[2];
  const year = game.season.startYear;
  const region = game.scouting?.region;
  const scouted = new Set(region ? REGIONS[region].nations : []);
  const results = [];
  const name = filters.name.trim().length >= 2 ? normalize(filters.name.trim()) : null;
  for (const player of Object.values(game.players)) {
    if (name) {
      if (player.nationalPool || !normalize(player.name).includes(name)) continue;
      results.push({ player, ovr: overall(player) });
      continue;
    }
    if (!player.clubId || player.clubId === club.id) continue;
    const other = game.clubs[player.clubId];
    if (filters.scope === 'league' && other.leagueId !== club.leagueId) continue;
    if (filters.scope === 'country' && other.country !== club.country) continue;
    if (filters.scope === 'scout' && !scouted.has(player.nat)) continue;
    if (positions && !positions.includes(player.pos)) continue;
    if (ageOf(player, year) > filters.age) continue;
    const ovr = overall(player);
    if (ovr < filters.rating) continue;
    if (filters.price && valueOf(game, player) > filters.price) continue;
    results.push({ player, ovr });
  }
  return results.sort((a, b) => b.ovr - a.ovr).slice(0, MAX_RESULTS).map((item) => item.player);
}

export function playerList(game, players, emptyText) {
  if (!players.length) return h('p', { class: 'muted center' }, emptyText);
  const year = game.season.startYear;
  return h('section', { class: 'card card-flush' }, players.map((player) => {
    const rating = overall(player);
    const club = player.clubId ? game.clubs[player.clubId].name : 'Вільний агент';
    return h('button', { class: 'player-row', onClick: () => navigate(`/player/${player.id}`) },
      h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]),
      h('span', { class: 'player-main' },
        h('strong', {}, `${nationFlag(player.nat)} ${player.name}`),
        h('span', { class: 'muted small' }, `${club} · ${ageOf(player, year)} р. · ${formatMoney(valueOf(game, player))}`)),
      h('span', { class: `rating ${ratingBand(rating)}` }, rating));
  }));
}

function dealsList(game) {
  const deals = Object.entries(game.negotiations || {}).filter(([, deal]) => deal.stage !== 'failed');
  if (!deals.length) return h('p', { class: 'muted center' }, 'Активних переговорів немає. Знайди гравця й натисни «Трансфер».');
  return playerList(game, deals.map(([id]) => game.players[id]).filter(Boolean), '');
}

// Free agents with the same position chips as the search.
function freeAgents(game) {
  const root = h('div', {});
  const paint = () => {
    const positions = POSITION_FILTERS.find(([id]) => id === filters.pos)[2];
    const players = (game.freeAgents || []).map((id) => game.players[id])
      .filter((p) => p && (!positions || positions.includes(p.pos))).sort((a, b) => overall(b) - overall(a));
    setChildren(root,
      h('div', { class: 'chip-row' }, POSITION_FILTERS.map(([id, label]) => h('button', {
        class: filters.pos === id ? 'chip selected' : 'chip', onClick: () => { filters.pos = id; paint(); },
      }, label))),
      playerList(game, players.slice(0, 60), 'Вільних агентів немає'));
  };
  paint();
  return root;
}


// Latest deals around Europe (newest first).
function transferNews(game) {
  const log = game.transferLog || [];
  if (!log.length) return h('p', { class: 'muted center' }, 'Трансферів ще не було.');
  return h('section', { class: 'card card-flush' }, log.slice(0, 50).map((deal) => h('button', { class: 'player-row', onClick: () => navigate(`/player/${deal.playerId}`) },
    h('span', { class: 'player-main' }, h('strong', {}, deal.name),
      h('span', { class: 'muted small' }, `${game.clubs[deal.from]?.name || 'Вільний агент'} → ${game.clubs[deal.to]?.name || '—'} · ${formatDate(deal.date)}`)),
    h('span', { class: 'small nowrap' }, deal.loan ? 'оренда' : deal.fee ? formatMoney(deal.fee) : 'вільний'))));
}
