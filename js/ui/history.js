// History views: a player's career, a league's past champions and awards,
// a club's honours and the season awards.
import { h } from './dom.js';
import { clubBadge } from './theme.js';
import { navigate } from '../router.js';
import { formatSeason } from '../format.js';

const rating = (value) => (value / 100).toFixed(2).replace('.', ',');

// Past seasons plus the current one (if the player has played).
export function careerCard(game, player) {
  const rows = [...(player.history || [])];
  const s = player.stats;
  if (s?.apps) rows.push([game.season.startYear, player.clubId, s.apps, s.goals, s.assists, Math.round((s.ratingSum / s.apps) * 100)]);
  if (!rows.length) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Кар\'єра'),
    h('table', { class: 'table' },
      h('thead', {}, h('tr', {},
        h('th', { class: 'col-club' }, 'Сезон'), h('th', { class: 'col-num' }, 'М'), h('th', { class: 'col-num' }, 'Г'),
        h('th', { class: 'col-num' }, 'А'), h('th', { class: 'col-coef' }, 'Оц.'))),
      h('tbody', {}, [...rows].reverse().map(([year, clubId, apps, goals, assists, avg]) => {
        const club = game.clubs[clubId];
        return h('tr', {},
          h('td', { class: 'col-club' }, h('div', { class: 'club-cell' }, club ? clubBadge(club, 22) : null,
            h('span', { class: 'name' }, `${formatSeason(year)} ${club ? club.short : ''}`))),
          h('td', {}, apps), h('td', {}, goals), h('td', {}, assists), h('td', { class: 'col-coef' }, rating(avg)));
      }))));
}

function awardLine(game, label, award, extra) {
  if (!award) return null;
  const club = game.clubs[award.clubId];
  const mine = award.clubId === game.userClubId;
  return h('button', { class: mine ? 'player-row mine' : 'player-row', onClick: () => game.players[award.id] && navigate(`/player/${award.id}`) },
    club ? clubBadge(club, 24) : null,
    h('span', { class: 'player-main' }, h('strong', {}, award.name), h('span', { class: 'muted small' }, `${label}${club ? ` · ${club.name}` : ''}`)),
    h('strong', {}, extra(award)));
}

export function awardsCard(game, awards, title) {
  if (!awards || (!awards.mvp && !awards.scorer && !awards.young)) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, title),
    awardLine(game, 'Гравець сезону', awards.mvp, (a) => rating(a.rating * 100)),
    awardLine(game, 'Найкращий бомбардир', awards.scorer, (a) => `${a.goals} ⚽`),
    awardLine(game, 'Найкращий молодий гравець', awards.young, (a) => rating(a.rating * 100)));
}

export function leagueHistoryCard(game, leagueId) {
  const seasons = [...(game.records?.leagues?.[leagueId] || [])].reverse().slice(0, 10);
  if (!seasons.length) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Історія ліги'),
    seasons.map((entry) => {
      const champion = game.clubs[entry.champion];
      const scorer = entry.awards?.scorer;
      return h('div', { class: 'player-row' }, clubBadge(champion, 24),
        h('span', { class: 'player-main' },
          h('strong', {}, `${formatSeason(entry.year)} · ${champion.name}`),
          h('span', { class: 'muted small' }, [`${entry.points} очок`, scorer ? `бомбардир ${scorer.name} (${scorer.goals})` : '',
            entry.awards?.mvp ? `гравець сезону ${entry.awards.mvp.name}` : ''].filter(Boolean).join(' · '))));
    }));
}

// A player's individual awards (Ballon d'Or and the like).
export function playerAwardsCard(player) {
  if (!player.awards?.length) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, `Нагороди · ${player.awards.length}`),
    [...player.awards].reverse().map(([year, name]) => h('div', { class: 'player-row' },
      h('span', { class: 'pos-badge' }, '🏅'),
      h('span', { class: 'player-main' }, h('strong', {}, name), h('span', { class: 'muted small' }, formatSeason(year))))));
}

// Trophies won in this career, grouped by competition.
export function honoursCard(game, clubId) {
  const list = game.records?.honours?.[clubId] || [];
  if (!list.length) return null;
  const groups = new Map();
  for (const [year, name] of list) groups.set(name, [...(groups.get(name) || []), year]);
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, `Трофеї · ${list.length}`),
    [...groups.entries()].map(([name, years]) => h('div', { class: 'player-row' },
      h('span', { class: 'pos-badge' }, `×${years.length}`),
      h('span', { class: 'player-main' }, h('strong', {}, `🏆 ${name}`),
        h('span', { class: 'muted small' }, years.map(formatSeason).join(', '))))));
}
