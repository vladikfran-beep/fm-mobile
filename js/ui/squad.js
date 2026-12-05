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
import { staffStars } from '../staff.js';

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
      h('span', { class: 'muted small' }, [`${nationFlag(player.nat)} ${ageOf(player, year)} р.`, statusText(player)].filter(Boolean).join(' · ')),
    ),
    h('span', { class: `rating ${ratingBand(rating)}` }, rating),
  );
}

export function statusText(player) {
  if (player.injury) return `🚑 ${player.injury.days} дн.`;
  if (player.susp > 0) return '🟥 дискваліфікація';
  const parts = [];
  if ((player.condition ?? 100) < 75) parts.push(`⚡ ${Math.round(player.condition)}%`);
  if ((player.form || 0) >= 3) parts.push('▲ форма');
  if ((player.form || 0) <= -3) parts.push('▼ форма');
  return parts.join(' · ');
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
      infoRow(player.clubId === game.userClubId ? 'Потенціал' : 'Потенціал (оцінка скаута)', stars(potentialEstimate(game, player))),
      infoRow('Форма', formText(player.form || 0)),
      infoRow('Сили', `${Math.round(player.condition ?? 100)}%`),
      infoRow('Мораль', moraleText(player.morale ?? 60)),
      infoRow('Стан', player.injury ? `Травма, ${player.injury.days} дн.` : player.susp > 0 ? 'Дискваліфікація' : 'Готовий'),
      infoRow('Статус', player.youth ? 'Академія' : 'Перша команда'),
    ),
    seasonStats(player),
  ];
}

function formText(form) {
  const label = form >= 6 ? 'Чудова' : form >= 2 ? 'Добра' : form > -2 ? 'Звичайна' : form > -6 ? 'Погана' : 'Жахлива';
  return `${label} (${form > 0 ? '+' : ''}${form})`;
}

function moraleText(morale) {
  return morale >= 80 ? 'Відмінна' : morale >= 60 ? 'Добра' : morale >= 40 ? 'Нормальна' : morale >= 20 ? 'Низька' : 'Дуже низька';
}

function seasonStats(player) {
  const s = player.stats;
  if (!s || !s.apps) return null;
  return h('section', { class: 'card stat-row stat-row-4' },
    h('div', { class: 'stat' }, h('strong', {}, s.apps), h('span', { class: 'muted small' }, 'матчів')),
    h('div', { class: 'stat' }, h('strong', {}, s.goals), h('span', { class: 'muted small' }, 'голів')),
    h('div', { class: 'stat' }, h('strong', {}, s.assists), h('span', { class: 'muted small' }, 'асистів')),
    h('div', { class: 'stat' }, h('strong', {}, (s.ratingSum / s.apps).toFixed(2).replace('.', ',')), h('span', { class: 'muted small' }, 'сер. оцінка')),
  );
}

// Other clubs' potential is only as accurate as the user's scout.
function potentialEstimate(game, player) {
  const real = ratingToHalfStars(player.pot);
  if (player.clubId === game.userClubId) return real;
  const error = Math.round((10 - staffStars(game, game.userClubId, 'scout')) / 3);
  const hash = [...player.id].reduce((sum, char) => sum + char.charCodeAt(0) * 7, 0);
  const noise = error ? (hash % (2 * error + 1)) - error : 0;
  return Math.min(10, Math.max(1, real + noise));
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
