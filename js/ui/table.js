// League tables for every league, with promotion/relegation zones and top scorers.
import { h } from './dom.js';
import { clubBadge } from './theme.js';
import { getSession } from '../state.js';
import { navigate } from '../router.js';
import { standings, topScorers } from '../season/season.js';
import { COUNTRIES } from '../../data/index.js';
import { zonesFor } from '../season/zones.js';
import { competitionView } from './competitions.js';
import { leagueHistoryCard } from './history.js';
import { formPills } from './common.js';
import { compBanner } from './compBrand.js';

export function renderTable(leagueParam) {
  const { game } = getSession();
  if (leagueParam === 'uefa' || game.competitions?.[leagueParam]) {
    return [leagueSelect(game, leagueParam), compBanner(game, leagueParam), competitionView(game, leagueParam)];
  }
  const leagueId = game.leagues[leagueParam] ? leagueParam : game.clubs[game.userClubId].leagueId;
  const rows = standings(game, leagueId);
  const zones = zonesFor(game, leagueId);
  return [
    leagueSelect(game, leagueId),
    compBanner(game, leagueId),
    h('section', { class: 'card card-flush' },
      h('table', { class: 'table' },
        h('thead', {}, h('tr', {},
          h('th', { class: 'col-pos' }, '#'), h('th', { class: 'col-club' }, 'Клуб'),
          h('th', { class: 'col-num' }, 'І'),
          h('th', { class: 'col-num desk' }, 'В'), h('th', { class: 'col-num desk' }, 'Н'), h('th', { class: 'col-num desk' }, 'П'),
          h('th', { class: 'col-goals desk' }, 'М'), h('th', { class: 'col-form desk' }, 'Форма'),
          h('th', { class: 'col-num' }, 'РМ'), h('th', { class: 'col-num' }, 'О'),
        )),
        h('tbody', {}, rows.map((row, index) => tableRow(game, row, index + 1, zones[index + 1]))),
      ),
      legend(zones),
    ),
    scorersCard(game, leagueId),
    leagueHistoryCard(game, leagueId),
  ];
}

// Leagues and cups by country, then the UEFA competitions and ranking.
function leagueSelect(game, selected) {
  const option = (id, name) => h('option', { value: id, selected: id === selected }, name);
  const comps = Object.values(game.competitions || {});
  return h('select', { class: 'select', 'aria-label': 'Турнір', onChange: (event) => navigate(`/table/${event.target.value}`) },
    comps.some((comp) => comp.kind === 'europe') ? h('optgroup', { label: '🇪🇺 УЄФА' },
      comps.filter((comp) => comp.kind === 'europe').map((comp) => option(comp.id, comp.name)),
      option('uefa', 'Коефіцієнти УЄФА')) : null,
    COUNTRIES.map((country) => h('optgroup', { label: `${country.flag} ${country.name}` },
      country.leagueIds.filter((id) => game.leagues[id]).map((id) => option(id, game.leagues[id].name)),
      comps.filter((comp) => comp.kind !== 'europe' && comp.country === country.id).map((comp) => option(comp.id, comp.name)))));
}

function tableRow(game, row, position, zone) {
  const club = game.clubs[row.clubId];
  const mine = row.clubId === game.userClubId;
  return h('tr', { class: [mine ? 'mine' : '', zone ? `zone-${zone.kind}` : ''].join(' ').trim() || null },
    h('td', { class: 'col-pos' }, position),
    h('td', { class: 'col-club' }, h('div', { class: 'club-cell' }, clubBadge(club, 24), h('span', { class: 'name' }, club.name))),
    h('td', {}, row.p),
    h('td', { class: 'desk' }, row.w), h('td', { class: 'desk' }, row.d), h('td', { class: 'desk' }, row.l),
    h('td', { class: 'desk' }, `${row.gf}:${row.ga}`),
    h('td', { class: 'desk' }, formPills(club.recent)),
    h('td', {}, row.gf - row.ga > 0 ? `+${row.gf - row.ga}` : row.gf - row.ga),
    h('td', {}, h('strong', {}, row.pts)),
  );
}

function legend(zones) {
  const kinds = new Map();
  for (const zone of Object.values(zones)) kinds.set(zone.kind, zone.label);
  if (!kinds.size) return null;
  return h('div', { class: 'legend' }, [...kinds.entries()].map(([kind, label]) => h('span', { class: `legend-item zone-${kind}` }, label)));
}

function scorersCard(game, leagueId) {
  const scorers = topScorers(game, leagueId, 10);
  if (!scorers.length) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Бомбардири ліги'),
    scorers.map((player, index) => h('button', { class: 'player-row', onClick: () => navigate(`/player/${player.id}`) },
      h('span', { class: 'pos-badge' }, index + 1),
      h('span', { class: 'player-main' }, h('strong', {}, player.name), h('span', { class: 'muted small' }, game.clubs[player.clubId].name)),
      h('strong', {}, `${player.stats.lgGoals}`))));
}
