// Squad list and player card.
import { h, emptyState, infoRow } from './dom.js';
import { icon } from './icons.js';
import { clubBadge } from './theme.js';
import { stars } from './stars.js';
import { getSession, clubPlayers } from '../state.js';
import { navigate } from '../router.js';
import {
  POSITIONS, POSITION_GROUPS, POSITION_SHORT, POSITION_NAMES,
  overall, ageOf, attributeNames, ratingBand, ratingToHalfStars,
} from '../players.js';
import { nationFlag, nationName } from '../../data/nations.js';

export function renderSquad() {
  const { game } = getSession();
  const year = game.season.startYear;
  const players = clubPlayers(game, game.userClubId);
  const firstTeam = players.filter((player) => !player.youth);
  const youth = players.filter((player) => player.youth);
  return [
    squadSummary(firstTeam, year),
    POSITION_GROUPS.map((group) => playerGroup(
      group.label,
      firstTeam.filter((player) => group.positions.includes(player.pos)),
      year,
    )),
    playerGroup('Молодь (академія)', youth, year),
  ];
}

function squadSummary(players, year) {
  const average = Math.round(players.reduce((sum, player) => sum + overall(player), 0) / players.length);
  const averageAge = players.reduce((sum, player) => sum + ageOf(player, year), 0) / players.length;
  return h('section', { class: 'card stat-row' },
    stat(players.length, 'гравців'),
    stat(average, 'сер. рейтинг'),
    stat(averageAge.toFixed(1).replace('.', ','), 'сер. вік'),
  );
}

function stat(value, label) {
  return h('div', { class: 'stat' }, h('strong', {}, value), h('span', { class: 'muted small' }, label));
}

function playerGroup(label, players, year) {
  if (players.length === 0) return null;
  const sorted = [...players].sort((a, b) => (
    POSITIONS.indexOf(a.pos) - POSITIONS.indexOf(b.pos) || overall(b) - overall(a)
  ));
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, label),
    sorted.map((player) => playerRow(player, year)),
  );
}

function playerRow(player, year) {
  const rating = overall(player);
  return h('button', { class: 'player-row', onClick: () => navigate(`/player/${player.id}`) },
    h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]),
    h('span', { class: 'player-main' },
      h('strong', {}, player.name),
      h('span', { class: 'muted small' }, `${nationFlag(player.nat)} ${ageOf(player, year)} р.`),
    ),
    h('span', { class: `rating ${ratingBand(rating)}` }, rating),
  );
}

export function renderPlayer(playerId) {
  const { game } = getSession();
  const player = game.players[playerId];
  if (!player) return emptyState('squad', 'Гравця не знайдено', 'Можливо, він уже не в клубі.');
  const club = game.clubs[player.clubId];
  const names = attributeNames(player);
  return [
    h('button', { class: 'btn btn-ghost', onClick: () => navigate('/squad') }, icon('back', 20), 'До складу'),
    playerHero(player, club, game.season.startYear),
    h('section', { class: 'card' },
      h('h2', {}, 'Атрибути'),
      player.attrs.map((value, index) => attributeBar(names[index], value)),
    ),
    h('section', { class: 'card info-list' },
      infoRow('Потенціал', stars(ratingToHalfStars(player.pot))),
      infoRow('Статус', player.youth ? 'Академія' : 'Перша команда'),
    ),
  ];
}

function playerHero(player, club, year) {
  const rating = overall(player);
  return h('section', { class: 'card player-hero' },
    h('div', { class: `rating-big ${ratingBand(rating)}` },
      h('strong', {}, rating),
      h('span', {}, POSITION_SHORT[player.pos]),
    ),
    h('div', { class: 'player-hero-text' },
      h('h1', {}, player.name),
      h('p', { class: 'muted' }, POSITION_NAMES[player.pos]),
      h('p', {}, `${nationFlag(player.nat)} ${nationName(player.nat)} · ${ageOf(player, year)} р.`),
      h('p', { class: 'club-line' }, clubBadge(club, 22), club.name),
    ),
  );
}

function attributeBar(label, value) {
  return h('div', { class: `attr-row ${ratingBand(value)}` },
    h('span', { class: 'attr-label' }, label),
    h('span', { class: 'attr-track' }, h('span', { class: 'attr-fill', style: { '--value': `${value}%` } })),
    h('strong', { class: 'attr-value' }, value),
  );
}
