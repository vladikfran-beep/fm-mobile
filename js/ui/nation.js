// National teams: the user's national team (squad call-up, formation,
// fixtures), vacancies, and the international competitions of the season.
import { h, toast, notifyError, confirmButton, setChildren } from './dom.js';
import { icon } from './icons.js';
import { clubBadge } from './theme.js';
import { stars } from './stars.js';
import { getSession, persist } from '../state.js';
import { navigate } from '../router.js';
import { POSITION_SHORT, overall, ageOf, ratingBand, ratingToHalfStars } from '../players.js';
import { formatDate } from '../season/dates.js';
import { FORMATION_IDS } from '../engine/formations.js';
import { nationVacancies, takeNation, leaveNation, togglePick, resetPicks } from '../nations/career.js';
import { eligiblePlayers } from '../nations/teams.js';
import { groupTable } from '../nations/competitions.js';
import { fixtureRow, compName } from './common.js';

export function renderNation(param) {
  const { game } = getSession();
  if (param && game.intl?.comps?.[param]) return competitionView(game, game.intl.comps[param]);
  const root = h('div', {});
  const paint = () => setChildren(root,
    h('button', { class: 'btn btn-ghost', onClick: () => navigate('/club') }, icon('back', 20), 'До клубу'),
    h('h1', { class: 'page-title' }, '🌍 Збірні'),
    game.userNationId ? myTeam(game, game.clubs[game.userNationId], paint) : vacancies(game, paint),
    competitionsCard(game));
  paint();
  return root;
}

async function save(paint, text) {
  if (text) toast(text);
  paint();
  try { await persist(); } catch (error) { notifyError(error); }
}

function vacancies(game, paint) {
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Очолити збірну'),
    h('p', { class: 'muted small card-note' }, 'Збірну можна тренувати паралельно з клубом. Вакансії залежать від репутації.'),
    nationVacancies(game).slice(0, 20).map(({ team, open }) => h('div', { class: 'player-row contract-row' },
      h('div', { class: 'contract-main' }, clubBadge(team, 32),
        h('span', { class: 'player-main' }, h('strong', {}, team.name), h('span', { class: 'muted small' }, `сила ${team.level}`))),
      open ? h('button', { class: 'btn-inline', onClick: () => { takeNation(game, team.id); save(paint, `Ти тренер збірної: ${team.name}`); } }, 'Очолити')
        : h('span', { class: 'muted small' }, 'мала репутація'))));
}

function myTeam(game, team, paint) {
  return [
    h('section', { class: 'card club-hero' },
      clubBadge(team, 56),
      h('div', {}, h('h2', {}, team.name), stars(ratingToHalfStars(team.level)), h('p', { class: 'muted small' }, `Сила складу: ${team.level}`))),
    fixturesCard(game, team),
    formationCard(game, team, paint),
    squadCard(game, team, paint),
    confirmButton('Залишити збірну', 'Точно залишити?', () => { leaveNation(game); save(paint, 'Ти більше не тренуєш збірну'); }, 'btn-block btn-danger'),
  ];
}

function fixturesCard(game, team) {
  const fixtures = game.season.fixtures.filter((f) => f.home === team.id || f.away === team.id);
  if (!fixtures.length) return h('section', { class: 'card' }, h('p', { class: 'muted' }, 'Матчів збірної цього сезону поки немає.'));
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Матчі збірної'),
    fixtures.slice(-12).map((f) => [h('p', { class: 'muted small card-note' }, `${formatDate(f.date)} · ${compName(game, f.comp)} · ${f.round}`), fixtureRow(game, f, { highlight: true })]),
    h('p', { class: 'muted small card-note' }, 'Матчі збірної з\'являються в «Матчі», коли настає їхній день.'));
}

function formationCard(game, team, paint) {
  return h('section', { class: 'card' },
    h('h2', {}, 'Схема'),
    h('div', { class: 'chip-row' }, FORMATION_IDS.map((id) => h('button', {
      class: team.tactics.formation === id ? 'chip selected' : 'chip',
      onClick: () => { team.tactics.formation = id; team.lineup = null; save(paint); },
    }, id))),
    h('p', { class: 'muted small' }, 'Склад на матч обирає асистент за схемою; заміни й тактику міняєш під час гри.'));
}

function squadCard(game, team, paint) {
  const year = game.season.startYear;
  const selected = new Set(team.picks || team.playerIds);
  const players = eligiblePlayers(game, team.nat).slice(0, 45);
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, `Склад на збір · ${selected.size}`),
    h('p', { class: 'muted small card-note' }, team.picks ? 'Твій вибір (до 26 гравців). Травмованих замінить асистент.' : 'Обирає асистент: найкращі гравці за позиціями. Торкнись, щоб змінити.'),
    players.map((p) => h('button', { class: selected.has(p.id) ? 'player-row selected' : 'player-row', onClick: () => { togglePick(game, team, p.id); save(paint); } },
      h('span', { class: 'pos-badge' }, POSITION_SHORT[p.pos]),
      h('span', { class: 'player-main' }, h('strong', {}, `${selected.has(p.id) ? '✓ ' : ''}${p.name}`),
        h('span', { class: 'muted small' }, `${p.clubId ? game.clubs[p.clubId].name : 'без клубу'} · ${ageOf(p, year)} р.${p.injury ? ' · 🚑' : ''}${p.caps ? ` · ${p.caps} матч.` : ''}`)),
      h('span', { class: `rating ${ratingBand(overall(p))}` }, overall(p)))),
    team.picks ? h('div', { class: 'card-note' }, h('button', { class: 'btn btn-block', onClick: () => { resetPicks(game, team); save(paint, 'Склад знову обирає асистент'); } }, 'Повернути автовибір')) : null);
}

function competitionsCard(game) {
  const comps = Object.values(game.intl?.comps || {});
  const history = (game.intl?.history || []).slice(-6).reverse();
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Міжнародні турніри сезону'),
    comps.length ? comps.map((comp) => h('button', { class: 'player-row', onClick: () => navigate(`/nation/${comp.id}`) },
      h('span', { class: 'player-main' }, h('strong', {}, comp.name),
        h('span', { class: 'muted small' }, comp.winner ? `Переможець: ${game.clubs[comp.winner].name}` : comp.stage === 'ko' ? 'Плей-оф' : comp.stage === 'done' ? 'Завершено' : 'Груповий етап')))) : h('p', { class: 'muted card-note' }, 'Турнірів цього сезону немає.'),
    history.length ? [h('h3', { class: 'card-title' }, 'Переможці'), history.map((row) => h('p', { class: 'card-note small' }, `🏆 ${row.name}: ${game.clubs[row.winner]?.name || row.winner}`))] : null);
}

function competitionView(game, comp) {
  const mine = game.userNationId;
  const pick = (id) => (id === mine ? 'mine' : '');
  return [
    h('button', { class: 'btn btn-ghost', onClick: () => navigate('/nation') }, icon('back', 20), 'Збірні'),
    h('h1', { class: 'page-title' }, comp.name),
    (comp.rounds || []).slice().reverse().map((round) => h('section', { class: 'card card-flush' },
      h('h2', { class: 'card-title' }, round.name),
      round.ties.map((tie) => fixtureRow(game, game.season.fixtures[tie.fixture], { highlight: tie.a === mine || tie.b === mine })))),
    comp.groups.map((group) => h('section', { class: 'card card-flush' },
      h('h2', { class: 'card-title' }, `Група ${group.name}`),
      h('table', { class: 'table' },
        h('thead', {}, h('tr', {}, h('th', { class: 'col-club' }, 'Команда'), h('th', { class: 'col-num' }, 'І'), h('th', { class: 'col-num' }, 'РМ'), h('th', { class: 'col-num' }, 'О'))),
        h('tbody', {}, groupTable(game, group).map((row) => h('tr', { class: pick(row.id) },
          h('td', { class: 'col-club' }, h('span', { class: 'club-cell' }, clubBadge(game.clubs[row.id], 20), game.clubs[row.id].name)),
          h('td', {}, row.p), h('td', {}, `${row.gf - row.ga > 0 ? '+' : ''}${row.gf - row.ga}`), h('td', {}, h('strong', {}, row.pts)))))))),
  ];
}

export function capsText(player) {
  return player.caps ? `${player.caps} матч. · ${player.intGoals || 0} гол.` : null;
}

