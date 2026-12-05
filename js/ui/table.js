// League tables for every league, with promotion/relegation zones and top scorers.
import { h } from './dom.js';
import { clubBadge } from './theme.js';
import { getSession } from '../state.js';
import { navigate } from '../router.js';
import { standings, topScorers } from '../season/season.js';
import { COUNTRIES } from '../../data/index.js';
import { zonesFor } from '../season/zones.js';

export function renderTable(leagueParam) {
  const { game } = getSession();
  const leagueId = game.leagues[leagueParam] ? leagueParam : game.clubs[game.userClubId].leagueId;
  const rows = standings(game, leagueId);
  const zones = zonesFor(game, leagueId);
  return [
    leagueSelect(game, leagueId),
    h('section', { class: 'card card-flush' },
      h('table', { class: 'table' },
        h('thead', {}, h('tr', {},
          h('th', { class: 'col-pos' }, '#'), h('th', { class: 'col-club' }, 'Клуб'),
          h('th', { class: 'col-num' }, 'І'), h('th', { class: 'col-num' }, 'РМ'), h('th', { class: 'col-num' }, 'О'),
        )),
        h('tbody', {}, rows.map((row, index) => tableRow(game, row, index + 1, zones[index + 1]))),
      ),
      legend(zones),
    ),
    scorersCard(game, leagueId),
  ];
}

function leagueSelect(game, selected) {
  return h('select', { class: 'select', 'aria-label': 'Ліга', onChange: (event) => navigate(`/table/${event.target.value}`) },
    COUNTRIES.map((country) => h('optgroup', { label: `${country.flag} ${country.name}` },
      country.leagueIds.filter((id) => game.leagues[id]).map((id) => h('option', { value: id, selected: id === selected }, game.leagues[id].name)))));
}

function tableRow(game, row, position, zone) {
  const club = game.clubs[row.clubId];
  const mine = row.clubId === game.userClubId;
  return h('tr', { class: [mine ? 'mine' : '', zone ? `zone-${zone.kind}` : ''].join(' ').trim() || null },
    h('td', { class: 'col-pos' }, position),
    h('td', { class: 'col-club' }, h('div', { class: 'club-cell' }, clubBadge(club, 24), h('span', { class: 'name' }, club.name))),
    h('td', {}, row.p),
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
    h('h2', { class: 'card-title' }, 'Бомбардири (усі турніри)'),
    scorers.map((player, index) => h('button', { class: 'player-row', onClick: () => navigate(`/player/${player.id}`) },
      h('span', { class: 'pos-badge' }, index + 1),
      h('span', { class: 'player-main' }, h('strong', {}, player.name), h('span', { class: 'muted small' }, game.clubs[player.clubId].name)),
      h('strong', {}, `${player.stats.goals}`))));
}
