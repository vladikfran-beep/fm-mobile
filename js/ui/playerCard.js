// Player card in sections, like FIFA: overview, statistics, contract, history.
import { h, emptyState, infoRow, toast, notifyError, confirmButton, setChildren } from './dom.js';
import { careerCard, playerAwardsCard } from './history.js';
import { icon } from './icons.js';
import { clubBadge } from './theme.js';
import { stars } from './stars.js';
import { getSession, persist } from '../state.js';
import { navigate } from '../router.js';
import { POSITION_SHORT, POSITION_NAMES, overall, ageOf, attributeNames, ratingBand, ratingToHalfStars, matchRatingBand } from '../players.js';
import { nationFlag, nationName } from '../../data/nations.js';
import { staffStars } from '../staff.js';
import { formatMoney, transferWindowOpen } from '../economy.js';
import { valueOf, loanOut, releasePlayer, buyOption } from '../transfers.js';
import { recallLoan } from '../loans.js';
import { growthSection, growthText } from './playerGrowth.js';
import { extraPositions } from '../engine/lineup.js';
import { knownNation } from '../scouting.js';
import { compareButton } from './compare.js';

const SECTIONS = [['overview', 'Огляд'], ['stats', 'Статистика'], ['growth', 'Розвиток'], ['contract', 'Контракт'], ['history', 'Історія']];
const CATEGORY_NAMES = { league: 'Ліга', cup: 'Кубки', europe: 'Єврокубки', nation: 'Збірна' };
let lastSection = 'overview';

export function renderPlayer(playerId, section) {
  const { game } = getSession();
  const player = game.players[playerId];
  if (!player) return emptyState('squad', 'Гравця не знайдено', 'Можливо, він уже завершив кар\'єру.');
  const ui = { section: SECTIONS.some(([id]) => id === section) ? section : lastSection };
  const root = h('div', {});
  const paint = () => {
    lastSection = ui.section;
    setChildren(root,
      h('button', { class: 'btn btn-ghost', onClick: () => history.back() }, icon('back', 20), 'Назад'),
      playerSwitcher(game, player, ui.section),
      playerHero(game, player),
      h('div', { class: 'chip-row' }, SECTIONS.map(([id, label]) => h('button', {
        class: ui.section === id ? 'chip selected' : 'chip', onClick: () => { ui.section = id; paint(); },
      }, label))),
      ...sectionContent(game, player, ui.section, paint),
    );
  };
  paint();
  return root;
}

function sectionContent(game, player, section, paint) {
  if (section === 'growth') return growthSection(game, player, paint, potentialEstimate(game, player));
  if (section === 'stats') return [seasonTable(game, player), detailStats(player), lastRatings(player)];
  if (section === 'contract') return [contractCard(game, player)];
  if (section === 'history') return [playerAwardsCard(player), careerCard(game, player) || h('p', { class: 'muted center' }, 'Ще немає зіграних сезонів.')];
  return [quickActions(game, player), conditionCard(game, player), attributesCard(player), compareButton(game, player)];
}

// Teammates in squad order (position, then rating; academy last), or the
// free-agent list for a player without a club.
function teammates(game, player) {
  const ids = player.clubId ? game.clubs[player.clubId]?.playerIds || [] : (game.freeAgents || []).includes(player.id) ? game.freeAgents : [];
  return ids.map((id) => game.players[id]).filter(Boolean)
    .sort((a, b) => Number(Boolean(a.youth)) - Number(Boolean(b.youth)) || POSITION_ORDER.indexOf(a.pos) - POSITION_ORDER.indexOf(b.pos) || overall(b) - overall(a));
}

const POSITION_ORDER = ['GK', 'RB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST'];

// Switch to the previous / next player (or pick one) without leaving the card;
// the open section stays. On PC the ← → keys do the same.
function playerSwitcher(game, player, section) {
  const list = teammates(game, player);
  if (list.length < 2) return null;
  const index = list.findIndex((p) => p.id === player.id);
  const go = (id) => location.replace(`#/player/${id}/${section}`);
  const prev = list[(index - 1 + list.length) % list.length];
  const next = list[(index + 1) % list.length];
  return h('div', { class: 'player-switcher' },
    h('button', { class: 'btn', 'data-switch': 'prev', 'aria-label': `Попередній: ${prev.name}`, title: `${prev.name} (←)`, onClick: () => go(prev.id) }, '‹'),
    h('select', { class: 'select', 'aria-label': 'Інший гравець', onChange: (event) => go(event.target.value) },
      list.map((p) => h('option', { value: p.id, selected: p.id === player.id }, `${POSITION_SHORT[p.pos]} · ${p.name} · ${overall(p)}${p.youth ? ' · академія' : ''}`))),
    h('button', { class: 'btn', 'data-switch': 'next', 'aria-label': `Наступний: ${next.name}`, title: `${next.name} (→)`, onClick: () => go(next.id) }, '›'));
}

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (event) => {
    if (!location.hash.startsWith('#/player/') || ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)) return;
    const which = { ArrowLeft: 'prev', ArrowRight: 'next' }[event.key];
    if (which) document.querySelector(`[data-switch="${which}"]`)?.click();
  });
}

function playerHero(game, player) {
  const rating = overall(player);
  const club = player.clubId ? game.clubs[player.clubId] : null;
  return h('section', { class: 'card player-hero' },
    h('div', { class: `rating-big ${ratingBand(rating)}` }, h('strong', {}, rating), h('span', {}, POSITION_SHORT[player.pos])),
    h('div', { class: 'player-hero-text' },
      h('h1', {}, player.name),
      h('p', { class: 'muted' }, POSITION_NAMES[player.pos], extraPositions(player).length ? ` · також: ${extraPositions(player).map((pos) => POSITION_SHORT[pos]).join(', ')}` : '', growthText(player) ? ' · ' : '', growthText(player)),
      h('p', {}, `${nationFlag(player.nat)} ${nationName(player.nat)} · ${ageOf(player, game.season.startYear)} р.`),
      club ? h('p', { class: 'club-line' }, clubBadge(club, 22), club.name) : h('p', { class: 'muted' }, 'Вільний агент')));
}

// Overview: the most common action right at hand.
function quickActions(game, player) {
  if (player.clubId === game.userClubId) {
    const expiring = player.contract && player.contract.until <= game.season.startYear + 1;
    return expiring && !player.loan
      ? h('section', { class: 'card' }, h('p', { class: 'warn small' }, `Контракт закінчується влітку ${player.contract.until}.`),
        h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate(`/renew/${player.id}`) }, 'Продовжити контракт'))
      : null;
  }
  return h('section', { class: 'card info-list' },
    infoRow('Вартість', formatMoney(valueOf(game, player))),
    h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate(`/offer/${player.id}`) }, player.clubId ? 'Трансфер' : 'Підписати'));
}

function conditionCard(game, player) {
  return h('section', { class: 'card info-list' },
    infoRow(player.clubId === game.userClubId ? 'Потенціал' : 'Потенціал (оцінка скаута)', stars(potentialEstimate(game, player))),
    infoRow('Форма', formText(player.form || 0)),
    infoRow('Сили', `${Math.round(player.condition ?? 100)}%`),
    infoRow('Мораль', moraleText(player.morale ?? 60)),
    infoRow('Стан', player.injury ? `Травма, ${player.injury.days} дн.` : player.susp > 0 ? 'Дискваліфікація' : 'Готовий'),
    infoRow('Статус', player.loan ? 'В оренді' : player.youth ? 'Академія' : 'Перша команда'),
    player.caps ? infoRow('Збірна', `${player.caps} матч. · ${player.intGoals || 0} гол.`) : null);
}

function attributesCard(player) {
  const names = attributeNames(player);
  return h('section', { class: 'card' }, h('h2', {}, 'Атрибути'), player.attrs.map((value, index) => attributeBar(names[index], value)));
}

function attributeBar(label, value) {
  return h('div', { class: `attr-row ${ratingBand(value)}` },
    h('span', { class: 'attr-label' }, label),
    h('span', { class: 'attr-track' }, h('span', { class: 'attr-fill', style: { '--value': `${value}%` } })),
    h('strong', { class: 'attr-value' }, value));
}

const avg = (sum, apps) => (apps ? (sum / apps).toFixed(2).replace('.', ',') : '—');

// This season by competition type, plus the total.
function seasonTable(game, player) {
  const s = player.stats;
  if (!s?.apps) return h('section', { class: 'card empty' }, h('p', { class: 'muted' }, 'Цього сезону ще не грав.'));
  const split = s.split || { league: [s.lgApps || 0, 0, s.lgGoals || 0, s.lgAssists || 0, 0] };
  const rows = Object.entries(split).filter(([, row]) => row[0] > 0);
  const row = (label, [apps, mins, goals, assists, ratingSum], bold) => h('tr', { class: bold ? 'mine' : null },
    h('td', { class: 'col-club' }, label), h('td', {}, apps), h('td', {}, goals), h('td', {}, assists),
    h('td', { class: 'col-coef' }, ratingSum ? avg(ratingSum, apps) : '—'));
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Сезон'),
    h('table', { class: 'table' },
      h('thead', {}, h('tr', {}, h('th', { class: 'col-club' }, 'Турнір'), h('th', { class: 'col-num' }, 'М'),
        h('th', { class: 'col-num' }, 'Г'), h('th', { class: 'col-num' }, 'А'), h('th', { class: 'col-coef' }, 'Оц.'))),
      h('tbody', {}, rows.map(([key, values]) => row(CATEGORY_NAMES[key] || key, values)),
        row('Усього', [s.apps, s.mins, s.goals, s.assists, s.ratingSum], true))));
}

function detailStats(player) {
  const s = player.stats;
  if (!s?.apps) return null;
  const defensive = ['GK', 'CB', 'RB', 'LB'].includes(player.pos);
  return h('section', { class: 'card info-list' },
    infoRow('Хвилини', `${s.mins}`),
    infoRow('Хвилин на гол', s.goals ? `${Math.round(s.mins / s.goals)}` : '—'),
    defensive ? infoRow('Сухі матчі', `${s.cleanSheets}`) : null,
    infoRow('Найкращий гравець матчу', `${s.motm || 0}`),
    infoRow('Картки', `🟨 ${s.yellow} · 🟥 ${s.red}`));
}

function lastRatings(player) {
  if (!player.last5?.length) return null;
  return h('section', { class: 'card' }, h('h2', {}, 'Останні оцінки'),
    h('div', { class: 'chip-row' }, player.last5.map((rating) => h('span', { class: `pill pill-score ${matchRatingBand(rating)}` }, rating.toFixed(1).replace('.', ',')))));
}

function contractCard(game, player) {
  const own = player.clubId === game.userClubId;
  const contract = player.contract ? `${formatMoney(player.contract.wage)}/тиж` : 'Без контракту';
  const rows = [
    infoRow('Вартість', formatMoney(valueOf(game, player))),
    infoRow('Зарплата', contract),
    player.contract ? infoRow('Контракт до', `літа ${player.contract.until}`) : null,
    player.clause ? infoRow('Відступні', formatMoney(player.clause)) : null,
    player.loan ? infoRow('Оренда', `з ${game.clubs[player.loan.from]?.name || '—'} до літа ${player.loan.until}`) : null,
    player.loan ? infoRow('Зарплату платить', player.clubId === game.userClubId ? 'твій клуб' : game.clubs[player.clubId].name) : null,
    player.loan?.option ? infoRow('Право викупу', formatMoney(player.loan.option)) : null,
    player.listed ? infoRow('Статус', 'Виставлений на продаж') : null,
  ];
  if (player.loan?.from === game.userClubId) {
    return h('section', { class: 'card info-list' }, rows,
      transferWindowOpen(game.date) ? confirmButton('Повернути з оренди', 'Точно повернути?', () => doRecall(game, player), 'btn-block') : null,
      h('button', { class: 'btn btn-block', onClick: () => navigate('/squad/loans') }, 'Усі оренди'));
  }
  if (!own) {
    return h('section', { class: 'card info-list' }, rows,
      h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate(`/offer/${player.id}`) }, player.clubId ? 'Трансфер' : 'Підписати'));
  }
  return h('section', { class: 'card info-list' }, rows,
    player.loan?.option ? confirmButton(`Викупити за ${formatMoney(player.loan.option)}`, 'Підтвердити викуп', () => doBuyOption(game, player), 'btn-primary btn-block') : null,
    !player.loan ? h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate(`/renew/${player.id}`) }, 'Продовжити контракт') : null,
    !player.loan ? h('button', { class: 'btn btn-block', onClick: () => toggleListed(player) }, player.listed ? 'Зняти з продажу' : 'Виставити на продаж') : null,
    !player.loan && transferWindowOpen(game.date) ? confirmButton('Віддати в оренду', 'Точно в оренду?', () => doLoan(game, player), 'btn-block') : null,
    !player.loan ? confirmButton('Розірвати контракт', 'Точно? Доведеться виплатити компенсацію', () => doRelease(game, player), 'btn-block btn-danger') : null);
}

function doRecall(game, player) {
  const result = recallLoan(game, player.id);
  if (result.status === 'recalled') afterChange(`${player.name} повернувся з ${game.clubs[result.clubId].name}`, `/player/${player.id}`);
  else toast('Повернути можна лише у трансферне вікно');
}

async function afterChange(message, route) {
  toast(message);
  try { await persist(); } catch (error) { notifyError(error); }
  if (route) navigate(route);
}

export function doBuyOption(game, player) {
  const result = buyOption(game, player.id);
  afterChange(result.status === 'bought' ? `${player.name} тепер твій гравець` : 'Не вистачає трансферного бюджету', `/player/${player.id}`);
}

function toggleListed(player) {
  player.listed = !player.listed;
  afterChange(player.listed ? "Гравця виставлено на продаж" : "Гравця знято з продажу", `/player/${player.id}`);
}

function doLoan(game, player) {
  const result = loanOut(game, player.id);
  if (result.status === 'loaned') afterChange(`Оренда: ${game.clubs[result.clubId].name}`, '/squad');
  else toast(result.status === 'closed' ? 'Вікно закрите' : 'Ніхто не хоче брати в оренду');
}

function doRelease(game, player) {
  const payout = releasePlayer(game, player.id);
  afterChange(`Контракт розірвано, компенсація ${formatMoney(payout)}`, '/squad');
}

function formText(form) {
  const label = form >= 6 ? 'Чудова' : form >= 2 ? 'Добра' : form > -2 ? 'Звичайна' : form > -6 ? 'Погана' : 'Жахлива';
  return `${label} (${form > 0 ? '+' : ''}${form})`;
}

function moraleText(morale) {
  return morale >= 80 ? 'Відмінна' : morale >= 60 ? 'Добра' : morale >= 40 ? 'Нормальна' : morale >= 20 ? 'Низька' : 'Дуже низька';
}

// Other clubs' potential is only as accurate as the user's scout.
export function potentialEstimate(game, player) {
  const real = ratingToHalfStars(player.pot);
  if (player.clubId === game.userClubId || knownNation(game, player.nat)) return real;
  const error = Math.round((10 - staffStars(game, game.userClubId, 'scout')) / 3);
  const hash = [...player.id].reduce((sum, char) => sum + char.charCodeAt(0) * 7, 0);
  const noise = error ? (hash % (2 * error + 1)) - error : 0;
  return Math.min(10, Math.max(1, real + noise));
}
