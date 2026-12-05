// Cups, European competitions and the UEFA coefficient ranking (Таблиця tab).
import { h } from './dom.js';
import { clubBadge } from './theme.js';
import { navigate } from '../router.js';
import { pensText } from './common.js';
import { formatDate } from '../season/dates.js';
import { aggregate } from '../cups/knockout.js';
import {
  europeTable, associationRanking, coefficientTotal, liveCoefficient, placesByRank,
} from '../cups/europe.js';
import { flagOf } from '../../data/nations.js';

export function competitionView(game, compId) {
  if (compId === 'uefa') return coefficientsView(game);
  const comp = game.competitions[compId];
  return [
    comp.winner ? winnerCard(game, comp) : null,
    comp.kind === 'europe' && comp.stage === 'league' ? leaguePhaseCard(game, comp) : null,
    [...comp.rounds].reverse().map((round) => roundCard(game, round)),
    comp.byes?.length ? h('p', { class: 'muted small' }, `${comp.byes.length} клубів стартують з наступного раунду`) : null,
    comp.kind === 'europe' && comp.stage !== 'league' ? leaguePhaseCard(game, comp) : null,
  ];
}

function winnerCard(game, comp) {
  const club = game.clubs[comp.winner];
  return h('section', { class: 'card club-hero' },
    clubBadge(club, 64), h('h2', {}, `🏆 ${club.name}`),
    comp.runnerUp ? h('p', { class: 'muted small' }, `Фіналіст: ${game.clubs[comp.runnerUp].name}`) : null);
}

function zoneOf(position) {
  if (position <= 8) return 'promo';
  return position <= 24 ? 'playoff' : null;
}

function leaguePhaseCard(game, comp) {
  const rows = europeTable(game, comp.id);
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Загальний етап'),
    h('table', { class: 'table' },
      h('thead', {}, h('tr', {},
        h('th', { class: 'col-pos' }, '#'), h('th', { class: 'col-club' }, 'Клуб'),
        h('th', { class: 'col-num' }, 'І'), h('th', { class: 'col-num' }, 'РМ'), h('th', { class: 'col-num' }, 'О'))),
      h('tbody', {}, rows.map((row, index) => {
        const club = game.clubs[row.clubId];
        const zone = zoneOf(index + 1);
        const classes = [row.clubId === game.userClubId ? 'mine' : '', zone ? `zone-${zone}` : ''].join(' ').trim();
        return h('tr', { class: classes || null },
          h('td', { class: 'col-pos' }, index + 1),
          h('td', { class: 'col-club' }, h('div', { class: 'club-cell' }, clubBadge(club, 24), h('span', { class: 'name' }, club.name))),
          h('td', {}, row.p), h('td', {}, row.gf - row.ga > 0 ? `+${row.gf - row.ga}` : row.gf - row.ga), h('td', {}, h('strong', {}, row.pts)));
      }))),
    h('div', { class: 'legend' },
      h('span', { class: 'legend-item zone-promo' }, '1/8 фіналу'), h('span', { class: 'legend-item zone-playoff' }, 'Плей-оф')));
}

function roundCard(game, round) {
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, round.name),
    round.ties.map((tie) => tieRow(game, tie)));
}

// One knockout tie from the first-named club's point of view.
function tieRow(game, tie) {
  const fixtures = tie.fixtures.map((id) => game.season.fixtures[id]);
  const last = fixtures[fixtures.length - 1];
  const played = fixtures.some((f) => f.result);
  const [ga, gb] = aggregate(game, tie);
  const legs = fixtures.length > 1 && played
    ? fixtures.map((f) => (f.result ? (f.home === tie.a ? `${f.result[0]}:${f.result[1]}` : `${f.result[1]}:${f.result[0]}`) : '–:–')).join(', ')
    : '';
  const detail = [legs, pensText(last, last.home !== tie.a), played ? '' : formatDate(fixtures[0].date)].filter(Boolean).join(' · ');
  const side = (clubId) => (tie.winner ? (tie.winner === clubId ? 'won' : 'lost') : '');
  const mine = tie.a === game.userClubId || tie.b === game.userClubId;
  return h('div', { class: mine ? 'fixture-row mine' : 'fixture-row' },
    h('span', { class: `fx-team fx-home ${side(tie.a)}` }, h('span', { class: 'name' }, game.clubs[tie.a].name), clubBadge(game.clubs[tie.a], 22)),
    h('strong', { class: 'fx-score' }, played ? `${ga}:${gb}` : '–:–', detail ? h('small', { class: 'fx-pens' }, detail) : null),
    h('span', { class: `fx-team ${side(tie.b)}` }, clubBadge(game.clubs[tie.b], 22), h('span', { class: 'name' }, game.clubs[tie.b].name)));
}

function coefficientsView(game) {
  const ranking = associationRanking(game);
  const userCountry = game.clubs[game.userClubId].country;
  const bySeason = [...ranking].sort((a, b) => liveCoefficient(game.associations[b]) - liveCoefficient(game.associations[a])).slice(0, 2);
  return [
    h('p', { class: 'muted small' }, 'Сума за 4 завершені сезони + поточний. Від місця залежить кількість клубів у єврокубках наступного сезону; дві найкращі асоціації сезону (★) отримують додаткове місце в Лізі чемпіонів.'),
    h('section', { class: 'card card-flush' },
      h('table', { class: 'table' },
        h('thead', {}, h('tr', {},
          h('th', { class: 'col-pos' }, '#'), h('th', { class: 'col-club' }, 'Асоціація'),
          h('th', { class: 'col-coef' }, 'Сезон'), h('th', { class: 'col-coef' }, 'Сума'))),
        h('tbody', {}, ranking.map((code, index) => {
          const association = game.associations[code];
          const [ucl] = placesByRank(index);
          return h('tr', { class: code === userCountry ? 'mine' : null },
            h('td', { class: 'col-pos' }, index + 1),
            h('td', { class: 'col-club' }, h('div', { class: 'list-text' },
              h('span', {}, `${flagOf(association.iso)} ${association.name}`),
              h('span', { class: 'muted small' }, `ЛЧ: ${ucl}`))),
            h('td', { class: 'col-coef' }, `${bySeason.includes(code) ? '★ ' : ''}${liveCoefficient(association).toFixed(2)}`),
            h('td', { class: 'col-coef' }, h('strong', {}, coefficientTotal(association).toFixed(2))));
        })))),
  ];
}

// Club screen: the user's competitions this season.
export function competitionsCard(game, rows) {
  if (!rows.length) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Турніри сезону'),
    rows.map(({ comp, status }) => h('button', { class: 'player-row', onClick: () => navigate(`/table/${comp.id}`) },
      h('span', { class: 'list-text' }, h('strong', {}, comp.name), h('span', { class: 'muted small' }, status)))));
}
