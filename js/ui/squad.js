// Squad tab views: players (sort and filter), season statistics, contracts.
import { h } from './dom.js';
import { getSession, clubPlayers, userClub } from '../state.js';
import { navigate } from '../router.js';
import { POSITIONS, POSITION_GROUPS, POSITION_SHORT, overall, ageOf, ratingBand, ratingToHalfStars } from '../players.js';
import { nationFlag } from '../../data/nations.js';
import { formatMoney } from '../economy.js';
import { valueOf } from '../transfers.js';
import { growthText } from './playerGrowth.js';
import { doBuyOption } from './playerCard.js';

const SORTS = {
  position: ['Позиція', null],
  rating: ['Рейтинг', (p) => overall(p)],
  potential: ['Потенціал', (p) => p.pot],
  growth: ['Ріст за сезон', (p) => overall(p) - (p.seasonOvr ?? overall(p))],
  age: ['Вік (молоді вгорі)', (p, year) => -ageOf(p, year)],
  form: ['Форма', (p) => p.form || 0],
  condition: ['Сили', (p) => p.condition ?? 100],
  value: ['Вартість', (p, year, game) => valueOf(game, p)],
  wage: ['Зарплата', (p) => p.contract?.wage || 0],
};
const FILTERS = {
  all: ['Усі', () => true],
  first: ['Перша команда', (p) => !p.youth],
  youth: ['Академія', (p) => p.youth],
  injured: ['Травмовані й дискв.', (p) => p.injury || p.susp > 0],
  listed: ['На продаж', (p) => p.listed],
  loan: ['Орендовані', (p) => p.loan],
};
const view = { sort: 'position', filter: 'all', statsBy: 'rating', statsComp: 'all' };

function select(options, value, onChange, label) {
  return h('select', { class: 'select', 'aria-label': label, onChange: (event) => onChange(event.target.value) },
    Object.entries(options).map(([id, [name]]) => h('option', { value: id, selected: id === value }, name)));
}

export function renderSquad() {
  const { game } = getSession();
  const year = game.season.startYear;
  const players = clubPlayers(game, game.userClubId).filter(FILTERS[view.filter][1]);
  const rerender = () => navigate('/squad');
  const controls = h('div', { class: 'select-row' },
    select(SORTS, view.sort, (value) => { view.sort = value; rerender(); }, 'Сортування'),
    select(FILTERS, view.filter, (value) => { view.filter = value; rerender(); }, 'Фільтр'));
  if (window.matchMedia?.('(min-width: 900px)').matches) {
    return [squadSummary(game, year), controls, squadTable(game, sortPlayers(game, players, year), year),
      h('button', { class: 'btn btn-block', onClick: () => navigate('/academy') }, '🎓 Академія і день набору')];
  }
  if (view.sort !== 'position') {
    const score = SORTS[view.sort][1];
    const sorted = [...players].sort((a, b) => score(b, year, game) - score(a, year, game));
    return [squadSummary(game, year), controls, h('section', { class: 'card card-flush' }, sorted.map((p) => playerRow(game, p, year)))];
  }
  return [
    squadSummary(game, year), controls,
    POSITION_GROUPS.map((group) => playerGroup(game, group.label, players.filter((p) => !p.youth && group.positions.includes(p.pos)), year)),
    playerGroup(game, 'Молодь (академія)', players.filter((p) => p.youth), year),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/academy') }, '🎓 Академія і день набору'),
  ];
}

function sortPlayers(game, players, year) {
  const score = SORTS[view.sort][1];
  if (!score) return [...players].sort((a, b) => Number(a.youth) - Number(b.youth) || POSITIONS.indexOf(a.pos) - POSITIONS.indexOf(b.pos) || overall(b) - overall(a));
  return [...players].sort((a, b) => score(b, year, game) - score(a, year, game));
}

// PC: the whole squad in one wide table, FM-style.
function squadTable(game, players, year) {
  const avgRating = (s) => (s.apps ? (s.ratingSum / s.apps).toFixed(2).replace('.', ',') : '—');
  const head = ['Поз.', 'Гравець', 'Вік', 'Рейт.', 'Пот.', 'Форма', 'Сили', 'М', 'Г', 'А', 'Оц.', 'Вартість', 'Зарплата', 'До'];
  return h('section', { class: 'card card-flush' },
    h('table', { class: 'table squad-table' },
      h('thead', {}, h('tr', {}, head.map((label, i) => h('th', { class: i === 1 ? 'col-club' : '' }, label)))),
      h('tbody', {}, players.map((p) => h('tr', { class: 'clickable', onClick: () => navigate(`/player/${p.id}`) },
        h('td', {}, h('span', { class: 'pos-badge' }, POSITION_SHORT[p.pos])),
        h('td', { class: 'col-club' }, h('span', { class: 'club-cell' }, `${nationFlag(p.nat)} `, h('strong', {}, p.name), growthText(p) ? ' ' : '', growthText(p),
          statusText(p) ? h('span', { class: 'muted small' }, ` ${statusText(p)}`) : null)),
        h('td', {}, ageOf(p, year)),
        h('td', {}, h('span', { class: `rating ${ratingBand(overall(p))}` }, overall(p))),
        h('td', {}, `${String(ratingToHalfStars(p.pot) / 2).replace('.', ',')}★`),
        h('td', {}, (p.form || 0) > 0 ? `+${Math.round(p.form)}` : Math.round(p.form || 0)),
        h('td', {}, `${Math.round(p.condition ?? 100)}%`),
        h('td', {}, p.stats.apps), h('td', {}, p.stats.goals), h('td', {}, p.stats.assists), h('td', {}, avgRating(p.stats)),
        h('td', {}, formatMoney(valueOf(game, p))),
        h('td', {}, p.contract ? formatMoney(p.contract.wage) : '—'),
        h('td', {}, p.loan ? 'оренда' : p.contract?.until || '—'))))));
}

function squadSummary(game, year) {
  const players = clubPlayers(game, game.userClubId).filter((p) => !p.youth);
  const average = Math.round(players.reduce((sum, p) => sum + overall(p), 0) / Math.max(1, players.length));
  const averageAge = players.reduce((sum, p) => sum + ageOf(p, year), 0) / Math.max(1, players.length);
  return h('section', { class: 'card stat-row' },
    stat(players.length, 'гравців'), stat(average, 'сер. рейтинг'), stat(averageAge.toFixed(1).replace('.', ','), 'сер. вік'));
}

function stat(value, label) {
  return h('div', { class: 'stat' }, h('strong', {}, value), h('span', { class: 'muted small' }, label));
}

function playerGroup(game, label, players, year) {
  if (!players.length) return null;
  const sorted = [...players].sort((a, b) => POSITIONS.indexOf(a.pos) - POSITIONS.indexOf(b.pos) || overall(b) - overall(a));
  return h('section', { class: 'card card-flush' }, h('h2', { class: 'card-title' }, label), sorted.map((p) => playerRow(game, p, year)));
}

function sortDetail(game, player, year) {
  if (view.sort === 'value') return formatMoney(valueOf(game, player));
  if (view.sort === 'wage') return player.contract ? `${formatMoney(player.contract.wage)}/тиж` : '';
  if (view.sort === 'condition') return `⚡ ${Math.round(player.condition ?? 100)}%`;
  return '';
}

function playerRow(game, player, year) {
  const rating = overall(player);
  const detail = sortDetail(game, player, year);
  return h('button', { class: 'player-row', onClick: () => navigate(`/player/${player.id}`) },
    h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]),
    h('span', { class: 'player-main' },
      h('strong', {}, player.name),
      h('span', { class: 'muted small' }, [`${nationFlag(player.nat)} ${ageOf(player, year)} р.`, detail, statusText(player)].filter(Boolean).join(' · '),
        growthText(player) ? ' · ' : '', growthText(player))),
    h('span', { class: `rating ${ratingBand(rating)}` }, rating));
}

export function statusText(player) {
  if (player.injury) return `🚑 ${player.injury.days} дн.`;
  if (player.susp > 0) return '🟥 дискваліфікація';
  const parts = [];
  if (player.listed) parts.push('💰 на продаж');
  if ((player.condition ?? 100) < 75) parts.push(`⚡ ${Math.round(player.condition)}%`);
  if ((player.form || 0) >= 3) parts.push('▲ форма');
  if ((player.form || 0) <= -3) parts.push('▼ форма');
  return parts.join(' · ');
}

// ---- Statistics ----

const STAT_COMPS = { all: ['Усі турніри'], league: ['Ліга'], cup: ['Кубки'], europe: ['Єврокубки'] };
const STAT_SORTS = { rating: ['Оцінка'], goals: ['Голи'], assists: ['Асисти'], apps: ['Матчі'], mins: ['Хвилини'] };

function statLine(player) {
  const s = player.stats || {};
  const row = view.statsComp === 'all' ? [s.apps || 0, s.mins || 0, s.goals || 0, s.assists || 0, s.ratingSum || 0] : (s.split?.[view.statsComp] || [0, 0, 0, 0, 0]);
  const [apps, mins, goals, assists, ratingSum] = row;
  return { apps, mins, goals, assists, rating: apps ? ratingSum / apps : 0 };
}

export function renderSquadStats() {
  const { game } = getSession();
  const rerender = () => navigate('/squad/stats');
  const rows = clubPlayers(game, game.userClubId).map((player) => ({ player, ...statLine(player) })).filter((row) => row.apps > 0)
    .sort((a, b) => b[view.statsBy] - a[view.statsBy]);
  return [
    h('div', { class: 'select-row' },
      select(STAT_COMPS, view.statsComp, (value) => { view.statsComp = value; rerender(); }, 'Турнір'),
      select(STAT_SORTS, view.statsBy, (value) => { view.statsBy = value; rerender(); }, 'Сортування')),
    rows.length ? h('section', { class: 'card card-flush' },
      h('table', { class: 'table' },
        h('thead', {}, h('tr', {}, h('th', { class: 'col-club' }, 'Гравець'), h('th', { class: 'col-num' }, 'М'),
          h('th', { class: 'col-num' }, 'Г'), h('th', { class: 'col-num' }, 'А'), h('th', { class: 'col-coef' }, 'Оц.'))),
        h('tbody', {}, rows.map((row) => h('tr', { onClick: () => navigate(`/player/${row.player.id}`) },
          h('td', { class: 'col-club' }, h('div', { class: 'club-cell' }, h('span', { class: 'pos-badge' }, POSITION_SHORT[row.player.pos]),
            h('span', { class: 'name' }, row.player.name))),
          h('td', {}, row.apps), h('td', {}, row.goals), h('td', {}, row.assists),
          h('td', { class: 'col-coef' }, row.rating.toFixed(2).replace('.', ','))))))) : h('p', { class: 'muted center' }, 'Ще немає зіграних матчів.'),
  ];
}

// ---- Contracts ----

export function renderContracts() {
  const { game } = getSession();
  const club = userClub(game);
  const year = game.season.startYear;
  const players = clubPlayers(game, club.id).filter((p) => p.contract && !p.loan)
    .sort((a, b) => a.contract.until - b.contract.until || overall(b) - overall(a));
  const bill = players.reduce((sum, p) => sum + p.contract.wage, 0);
  const groups = [
    [`Закінчуються влітку ${year + 1}`, players.filter((p) => p.contract.until <= year + 1), 'warn'],
    [`Влітку ${year + 2}`, players.filter((p) => p.contract.until === year + 2), ''],
    ['Пізніше', players.filter((p) => p.contract.until > year + 2), ''],
  ];
  return [
    h('section', { class: 'card info-list' },
      h('div', { class: 'info-row' }, h('span', {}, 'Зарплати гравців'), h('strong', {}, `${formatMoney(bill)}/тиж`)),
      h('div', { class: 'info-row' }, h('span', {}, 'Бюджет зарплат'), h('strong', {}, `${formatMoney(club.finance.wageBudget)}/тиж`)),
      h('p', { class: 'muted small' }, 'Хто не продовжить контракт — піде вільним агентом на початку наступного сезону.')),
    groups.map(([title, list, tone]) => (list.length ? h('section', { class: 'card card-flush' },
      h('h2', { class: `card-title ${tone}` }, `${title} · ${list.length}`),
      list.map((player) => contractRow(player))) : null)),
    loansCard(game, club),
  ];
}

// Players on loan here: when they go back, and the option to buy.
function loansCard(game, club) {
  const loans = clubPlayers(game, club.id).filter((p) => p.loan);
  if (!loans.length) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, `Орендовані · ${loans.length}`),
    loans.map((player) => h('div', { class: 'player-row contract-row' },
      h('button', { class: 'contract-main', onClick: () => navigate(`/player/${player.id}`) },
        h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]),
        h('span', { class: 'player-main' }, h('strong', {}, player.name),
          h('span', { class: 'muted small' }, `${overall(player)} · з ${game.clubs[player.loan.from]?.short || '—'} до літа ${player.loan.until}`))),
      player.loan.option ? h('button', { class: 'btn-inline', onClick: () => doBuyOption(game, player) }, `Викуп ${formatMoney(player.loan.option)}`) : null)),
    h('p', { class: 'muted small card-note' }, 'Оренди завершуються в кінці сезону. Викупити можна до того.'));
}

function contractRow(player) {
  return h('div', { class: 'player-row contract-row' },
    h('button', { class: 'contract-main', onClick: () => navigate(`/player/${player.id}`) },
      h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]),
      h('span', { class: 'player-main' }, h('strong', {}, player.name),
        h('span', { class: 'muted small' }, `${overall(player)} · ${formatMoney(player.contract.wage)}/тиж · до ${player.contract.until}`))),
    h('button', { class: 'btn-inline', onClick: () => navigate(`/renew/${player.id}`) }, 'Продовжити'));
}
