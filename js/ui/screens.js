// Club, match, calendar and table tabs. Match and calendar get their logic
// in stages 3 and 4; until then they explain what will appear there.
import { h, toast, notifyError, emptyState, infoRow } from './dom.js';
import { clubBadge } from './theme.js';
import { stars } from './stars.js';
import { getSession, persist, userClub, clubPlayers } from '../state.js';
import { MODES, MANAGER_ATTRIBUTES } from '../manager.js';
import { overall, ratingToHalfStars } from '../players.js';
import { COUNTRY_BY_ID } from '../../data/index.js';
import { formatSeason } from '../format.js';

export function renderClub() {
  const { slot, game } = getSession();
  const club = userClub(game);
  const league = game.leagues[club.leagueId];
  const country = COUNTRY_BY_ID[club.country];
  const firstTeam = clubPlayers(game, club.id).filter((player) => !player.youth);
  const average = Math.round(firstTeam.reduce((sum, player) => sum + overall(player), 0) / firstTeam.length);
  return [
    h('section', { class: 'card club-hero' },
      clubBadge(club, 88),
      h('h1', {}, club.name),
      h('p', { class: 'muted' }, `${country.flag} ${league.name}`),
      stars(ratingToHalfStars(club.level)),
    ),
    h('section', { class: 'card info-list' },
      infoRow('Стадіон', club.stadium),
      infoRow('Середній рейтинг складу', average),
      infoRow('Сезон', formatSeason(game.season.startYear)),
      infoRow('Слот сейву', `#${slot}`),
    ),
    managerCard(game),
    h('button', { class: 'btn btn-block', onClick: saveNow }, 'Зберегти зараз'),
  ];
}

function managerCard(game) {
  const { manager } = game;
  return h('section', { class: 'card info-list' },
    h('h2', { class: 'card-heading' }, manager.name),
    h('p', { class: 'muted small' }, `${MODES[game.mode].label} · репутація ${manager.reputation}`),
    MANAGER_ATTRIBUTES.map((attribute) => infoRow(attribute.label, stars(manager.stars[attribute.id]))),
  );
}

async function saveNow() {
  try {
    await persist();
    toast('Збережено');
  } catch (error) {
    notifyError(error);
  }
}

export function renderMatch() {
  return emptyState('match', 'Матч', 'Рушій симуляції з живим показом — етап 3.');
}

export function renderCalendar() {
  return emptyState('calendar', 'Календар', 'Розклад сезону з турами — етап 4.');
}

// All clubs with zero points, alphabetical. Real standings — stage 4.
export function renderTable() {
  const { game } = getSession();
  const league = game.leagues[userClub(game).leagueId];
  const clubs = league.clubIds
    .map((id) => game.clubs[id])
    .sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, league.name),
    h('table', { class: 'table' },
      h('thead', {}, h('tr', {},
        h('th', { class: 'col-pos' }, '#'), h('th', { class: 'col-club' }, 'Клуб'),
        h('th', { class: 'col-num' }, 'І'), h('th', { class: 'col-num' }, 'РМ'), h('th', { class: 'col-num' }, 'О'),
      )),
      h('tbody', {}, clubs.map((club, index) => tableRow(club, index + 1, club.id === game.userClubId))),
    ),
  );
}

function tableRow(club, position, isMine) {
  return h('tr', { class: isMine ? 'mine' : null },
    h('td', { class: 'col-pos' }, position),
    h('td', { class: 'col-club' }, h('div', { class: 'club-cell' }, clubBadge(club, 24), h('span', { class: 'name' }, club.name))),
    h('td', {}, 0), h('td', {}, 0), h('td', {}, h('strong', {}, 0)),
  );
}
