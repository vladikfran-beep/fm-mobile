// Cups, European competitions and the UEFA coefficient ranking (Таблиця tab).
import { h } from './dom.js';
import { clubBadge } from './theme.js';
import { navigate } from '../router.js';
import { pensText } from './common.js';
import { formatDate } from '../season/dates.js';
import { aggregate } from '../cups/knockout.js';
import {
  europeTable, associationRanking, coefficientTotal, liveCoefficient, placesByRank, clubCoefficient,
} from '../cups/europe.js';
import { setChildren } from './dom.js';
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

const COEF_VIEWS = [['ranking', 'Рейтинг країн'], ['changes', 'Зміни за сезон'], ['clubs', 'Клуби']];
let coefView = 'ranking';

function coefficientsView(game) {
  const root = h('div', {});
  const paint = () => setChildren(root,
    h('div', { class: 'chip-row' }, COEF_VIEWS.map(([id, label]) => h('button', {
      class: coefView === id ? 'chip selected' : 'chip', onClick: () => { coefView = id; paint(); },
    }, label))),
    { ranking: rankingTable, changes: changesTable, clubs: clubsTable }[coefView](game));
  paint();
  return root;
}

const signed = (value) => `${value > 0 ? '+' : ''}${value.toFixed(2)}`;

function rankMark(change) {
  if (!change) return h('span', { class: 'muted small' }, '—');
  return h('span', { class: change > 0 ? 'growth-up small' : 'growth-down small' }, change > 0 ? `▲${change}` : `▼${-change}`);
}

// How the association ranking moved this season: start (five finished
// seasons) vs now (four finished + this one).
function changesTable(game) {
  const now = associationRanking(game);
  const start = associationRanking(game, false);
  const userCountry = game.clubs[game.userClubId].country;
  return [
    h('p', { class: 'muted small' }, 'На старті сезону рахуються 5 завершених сезонів; зараз найстаріший випадає, а додаються очки цього сезону. «+сезон» — очки цього сезону, «Δ» — зміна суми.'),
    h('section', { class: 'card card-flush' },
      h('table', { class: 'table' },
        h('thead', {}, h('tr', {},
          h('th', { class: 'col-pos' }, '#'), h('th', { class: 'col-num' }, '±'), h('th', { class: 'col-club' }, 'Асоціація'),
          h('th', { class: 'col-coef' }, '+сезон'), h('th', { class: 'col-coef' }, 'Δ'), h('th', { class: 'col-coef' }, 'Сума'))),
        h('tbody', {}, now.map((code, index) => {
          const association = game.associations[code];
          const total = coefficientTotal(association);
          const delta = total - coefficientTotal(association, false);
          return h('tr', { class: code === userCountry ? 'mine' : null },
            h('td', { class: 'col-pos' }, index + 1),
            h('td', { class: 'col-num' }, rankMark(start.indexOf(code) - index)),
            h('td', { class: 'col-club' }, `${flagOf(association.iso)} ${association.name}`),
            h('td', { class: 'col-coef growth-up' }, liveCoefficient(association).toFixed(2)),
            h('td', { class: `col-coef ${delta >= 0 ? 'growth-up' : 'growth-down'}` }, signed(delta)),
            h('td', { class: 'col-coef' }, h('strong', {}, total.toFixed(2))));
        })))),
  ];
}

// Club coefficients counted from the start of the career (5 seasons).
function clubsTable(game) {
  const clubs = Object.values(game.clubs).filter((club) => club.coef);
  if (!clubs.length) return h('p', { class: 'muted center' }, 'Клубні коефіцієнти з\'являться після перших єврокубкових матчів.');
  const value = new Map(clubs.map((club) => [club.id, [clubCoefficient(game, club), clubCoefficient(game, club, false)]]));
  const now = [...clubs].sort((a, b) => value.get(b.id)[0] - value.get(a.id)[0]);
  const start = [...clubs].sort((a, b) => value.get(b.id)[1] - value.get(a.id)[1]).map((club) => club.id);
  const userIndex = now.findIndex((club) => club.id === game.userClubId);
  const shown = now.slice(0, 60);
  if (userIndex >= 60) shown.push(now[userIndex]);
  return [
    h('p', { class: 'muted small' }, 'Очки клубу в єврокубках за 5 сезонів: перемога 2, нічия 1, бонуси за участь і раунди. Як в УЄФА, не менше 20% коефіцієнта країни. «±» — зміна місця з початку сезону.'),
    h('section', { class: 'card card-flush' },
      h('table', { class: 'table' },
        h('thead', {}, h('tr', {},
          h('th', { class: 'col-pos' }, '#'), h('th', { class: 'col-num' }, '±'), h('th', { class: 'col-club' }, 'Клуб'),
          h('th', { class: 'col-coef' }, '+сезон'), h('th', { class: 'col-coef' }, 'Сума'))),
        h('tbody', {}, shown.map((club) => {
          const index = now.indexOf(club);
          const before = start.indexOf(club.id);
          return h('tr', { class: club.id === game.userClubId ? 'mine' : null },
            h('td', { class: 'col-pos' }, index + 1),
            h('td', { class: 'col-num' }, rankMark(before - index)),
            h('td', { class: 'col-club' }, h('span', { class: 'club-cell' }, clubBadge(club, 20), club.name)),
            h('td', { class: 'col-coef growth-up' }, club.coef.live ? `+${club.coef.live}` : '0'),
            h('td', { class: 'col-coef' }, h('strong', {}, value.get(club.id)[0].toFixed(1))));
        })))),
  ];
}

function rankingTable(game) {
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
