// Content of the five game tabs. Squad, match and calendar get their logic
// in stages 2, 3 and 4; until then they explain what will appear there.
import { h, toast, notifyError, emptyState } from './dom.js';
import { clubBadge } from './theme.js';
import { getSession, persist } from '../state.js';
import { formatSeason } from '../format.js';

export function renderClub() {
  const { slot, game } = getSession();
  const club = game.clubs[game.userClubId];
  const league = game.leagues[club.leagueId];
  return [
    h('section', { class: 'card club-hero' },
      clubBadge(club, 88),
      h('h1', {}, club.name),
      h('p', { class: 'muted' }, `${league.name} · ${league.country}`),
    ),
    h('section', { class: 'card info-list' },
      infoRow('Стадіон', club.stadium),
      infoRow('Менеджер', game.manager.name),
      infoRow('Сезон', formatSeason(game.season.startYear)),
      infoRow('Слот сейву', `#${slot}`),
    ),
    h('button', { class: 'btn btn-block', onClick: saveNow }, 'Зберегти зараз'),
  ];
}

function infoRow(label, value) {
  return h('div', { class: 'info-row' }, h('span', { class: 'muted' }, label), h('strong', {}, value));
}

async function saveNow() {
  try {
    await persist();
    toast('Збережено');
  } catch (error) {
    notifyError(error);
  }
}

export function renderSquad() {
  return emptyState('squad', 'Склад', 'Гравці з атрибутами з\'являться на етапі 2.');
}

export function renderMatch() {
  return emptyState('match', 'Матч', 'Рушій симуляції з живим показом — етап 3.');
}

export function renderCalendar() {
  return emptyState('calendar', 'Календар', 'Розклад сезону з турами — етап 4.');
}

// Stage 1: all clubs with zero points, alphabetical. Real standings — stage 4.
export function renderTable() {
  const { game } = getSession();
  const league = game.leagues[game.clubs[game.userClubId].leagueId];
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
