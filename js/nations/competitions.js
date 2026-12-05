// International football in a club season (August–July):
// - odd start years: qualifiers (Sep–Nov) for next summer's Euro or World Cup,
//   then the tournament itself in June–July;
// - even start years: Nations League groups (Sep–Nov) and Final Four in June.
// Competitions live in game.intl.comps; fixtures go into the season.
import { addFixture } from '../season/season.js';
import { addDays } from '../season/dates.js';
import { roundRobin, breakSaturdays } from '../season/schedule.js';
import { UEFA, WORLD, WC_HOSTS } from './data.js';
import { ntId, teamLevel, ensureNationalTeams, refreshFillers, updateLevels } from './teams.js';
import { addMessage } from '../inbox.js';
import { createRng } from '../rng.js';

const GROUP_NAMES = 'ABCDEFGHIJKL';

export function tournamentKind(year) {
  const summer = year + 1;
  if (summer % 2) return null;
  return summer % 4 === 2 ? 'wc' : 'euro';
}

export const TOURNAMENT_NAMES = { wc: 'Чемпіонат світу', euro: 'Чемпіонат Європи' };

// Thursday and Sunday around the Sep / Oct / Nov break Saturdays.
function autumnDates(year) {
  return breakSaturdays(year).slice(0, 3).flatMap((sat) => [addDays(sat, -2), addDays(sat, 1)]);
}

const TOURNAMENT_DATES = {
  euro: { groups: ['06-12', '06-16', '06-20'], ko: ['06-27', '07-03', '07-07', '07-12'] },
  wc: { groups: ['06-12', '06-18', '06-24'], ko: ['06-30', '07-05', '07-09', '07-14'] },
  nl: { ko: ['06-04', '06-08'] },
};
const KO_NAMES = { 16: '1/8 фіналу', 8: 'Чвертьфінал', 4: 'Півфінал', 2: 'Фінал' };

export function setupInternational(game) {
  if (game.nationalTeams && game.intl) newSeasonTeams(game);
  ensureNationalTeams(game);
  const year = game.season.startYear;
  const rng = createRng(`${game.careerId}-intl-${year}`);
  game.intl = { comps: {}, nl: game.intl?.nl || null, history: game.intl?.history || [] };
  const kind = tournamentKind(year);
  if (kind) createQualifiers(game, rng, kind);
  else createNationsLeague(game, rng);
}

// A new season: fresh squad fillers, squads called up again.
function newSeasonTeams(game) {
  refreshFillers(game);
  for (const team of Object.values(game.nationalTeams)) {
    team.window = null;
    team.playerIds = [];
  }
  updateLevels(game);
}

function byLevel(game, nats) {
  const level = Object.fromEntries(nats.map((nat) => [nat, game.clubs[ntId(nat)]?.level ?? teamLevel(game, nat)]));
  return [...nats].sort((a, b) => level[b] - level[a]);
}

// Pots by strength: each group takes one team from every pot.
function drawGroups(rng, ranked, groupCount) {
  const groups = Array.from({ length: groupCount }, (_, i) => ({ name: GROUP_NAMES[i], teams: [], fixtures: [] }));
  for (let pot = 0; pot * groupCount < ranked.length; pot += 1) {
    const slice = ranked.slice(pot * groupCount, (pot + 1) * groupCount);
    const shuffled = slice.map((t) => [t, rng.next()]).sort((a, b) => a[1] - b[1]).map(([t]) => t);
    shuffled.forEach((team, i) => groups[i].teams.push(team));
  }
  return groups;
}

function addGroupFixtures(game, comp, group, dates, rng, neutral = false, prefix = '') {
  const rounds = roundRobin(group.teams, dates.length > 3 ? 2 : 1, rng);
  rounds.forEach((pairs, i) => {
    if (!dates[i]) return;
    for (const [home, away] of pairs) {
      const fixture = addFixture(game.season, { comp: comp.id, round: `${prefix}Група ${group.name} · тур ${i + 1}`, date: dates[i], home, away, neutral, group: group.name });
      group.fixtures.push(fixture.id);
    }
  });
}

function createQualifiers(game, rng, kind) {
  const year = game.season.startYear;
  const teams = byLevel(game, UEFA).slice(0, 48).map(ntId);
  const comp = { id: 'int_q', kind: 'nation', type: 'groups', target: kind, name: `Кваліфікація: ${TOURNAMENT_NAMES[kind]}-${year + 1}`, groups: drawGroups(rng, teams, 12), stage: 'groups' };
  game.intl.comps[comp.id] = comp;
  for (const group of comp.groups) addGroupFixtures(game, comp, group, autumnDates(year), rng);
}

// Divisions of 16 (A, B, C): last edition's promotions and relegations
// first, then strength; newcomers start in C.
function nationsLeagueDivisions(game) {
  const ranked = byLevel(game, UEFA).slice(0, 48);
  const previous = game.intl.nl || {};
  const order = { A: 0, B: 1, C: 2 };
  const sorted = [...ranked].sort((a, b) => (order[previous[a]] ?? 2) - (order[previous[b]] ?? 2) || ranked.indexOf(a) - ranked.indexOf(b));
  return Object.fromEntries(sorted.map((nat, i) => [nat, 'ABC'[Math.floor(i / 16)]]));
}

function createNationsLeague(game, rng) {
  const year = game.season.startYear;
  const ranked = byLevel(game, UEFA).slice(0, 48);
  const nl = nationsLeagueDivisions(game);
  game.intl.nl = nl;
  for (const division of 'ABC') {
    const teams = ranked.filter((nat) => nl[nat] === division).map(ntId);
    if (teams.length < 4) continue;
    const comp = { id: `int_nl${division}`, kind: 'nation', type: 'groups', target: division === 'A' ? 'nlf' : null, division, name: `Ліга націй ${year}/${String(year + 1).slice(2)} · Ліга ${division}`, groups: drawGroups(rng, teams, Math.floor(teams.length / 4)), stage: 'groups' };
    game.intl.comps[comp.id] = comp;
    for (const group of comp.groups) addGroupFixtures(game, comp, group, autumnDates(year), rng);
  }
}

// Nations League: group winners go up, last places go down next edition.
function moveDivisions(game, division, tables) {
  const nl = game.intl.nl;
  const up = { B: 'A', C: 'B' }[division];
  const down = { A: 'B', B: 'C' }[division];
  for (const table of tables) {
    if (up) nl[table[0].id.slice(3)] = up;
    if (down) nl[table[table.length - 1].id.slice(3)] = down;
  }
}

// --- Tables ---------------------------------------------------------------

export function groupTable(game, group) {
  const rows = Object.fromEntries(group.teams.map((id) => [id, { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  for (const fid of group.fixtures) {
    const f = game.season.fixtures[fid];
    if (!f.result) continue;
    const [hg, ag] = f.result;
    const h = rows[f.home]; const a = rows[f.away];
    h.p += 1; a.p += 1; h.gf += hg; h.ga += ag; a.gf += ag; a.ga += hg;
    if (hg > ag) { h.w += 1; h.pts += 3; a.l += 1; } else if (hg < ag) { a.w += 1; a.pts += 3; h.l += 1; } else { h.d += 1; a.d += 1; h.pts += 1; a.pts += 1; }
  }
  return Object.values(rows).sort(rank);
}

function rank(a, b) {
  return b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.id.localeCompare(b.id);
}

const groupsDone = (game, comp) => comp.groups.every((g) => g.fixtures.every((id) => game.season.fixtures[id].result));

// --- Progress (after every played day) -------------------------------------

export function progressNations(game) {
  for (const comp of Object.values(game.intl?.comps || {})) {
    if (comp.stage === 'groups' && groupsDone(game, comp)) finishGroups(game, comp);
    else if (comp.stage === 'ko') progressKnockout(game, comp);
  }
}

function finishGroups(game, comp) {
  const rng = createRng(`${game.careerId}-intl-${comp.id}-groups`);
  const tables = comp.groups.map((g) => groupTable(game, g));
  if (comp.type === 'tournament') {
    const thirds = tables.map((t) => t[2]).filter(Boolean).sort(rank);
    const seeds = [...tables.map((t) => t[0]).sort(rank), ...tables.map((t) => t[1]).sort(rank), ...thirds.slice(0, 16 - 2 * tables.length)];
    const summer = game.season.startYear + 1;
    startKnockout(game, comp, seeds.map((row) => row.id), TOURNAMENT_DATES[comp.target].ko.map((d) => `${summer}-${d}`));
    return;
  }
  comp.stage = 'done';
  comp.standings = tables.map((t) => t.map((row) => row.id));
  if (comp.division) moveDivisions(game, comp.division, tables);
  if (comp.target === 'nlf') createNationsFinals(game, tables, rng);
  if (comp.target === 'wc' || comp.target === 'euro') createTournament(game, comp, tables, rng);
}

function createTournament(game, qualifiers, tables, rng) {
  const kind = qualifiers.target;
  const summer = game.season.startYear + 1;
  let teams = [...tables.map((t) => t[0].id), ...(kind === 'euro' ? tables.map((t) => t[1].id) : [tables.map((t) => t[1]).sort(rank)[0].id])];
  if (kind === 'wc') {
    const hosts = (WC_HOSTS[summer] || []).filter((nat) => WORLD[nat]);
    const others = Object.keys(WORLD).sort((a, b) => WORLD[b] - WORLD[a]).filter((nat) => !hosts.includes(nat));
    teams = [...teams, ...[...hosts, ...others].slice(0, 32 - teams.length).map(ntId)];
  }
  const ranked = [...teams].sort((a, b) => game.clubs[b].level - game.clubs[a].level);
  const comp = { id: 'int_t', kind: 'nation', type: 'tournament', target: kind, name: `${TOURNAMENT_NAMES[kind]}-${summer}`, groups: drawGroups(rng, ranked, teams.length / 4), stage: 'groups' };
  game.intl.comps[comp.id] = comp;
  const dates = TOURNAMENT_DATES[kind].groups.map((d) => `${summer}-${d}`);
  for (const group of comp.groups) addGroupFixtures(game, comp, group, dates, rng, true);
}

function createNationsFinals(game, tables, rng) {
  const summer = game.season.startYear + 1;
  const seeds = tables.map((t) => t[0]).sort(rank).map((row) => row.id);
  const comp = { id: 'int_nlf', kind: 'nation', type: 'finals', target: 'nl', name: `Фінал чотирьох Ліги націй ${summer}`, groups: [], stage: 'ko' };
  game.intl.comps[comp.id] = comp;
  startKnockout(game, comp, seeds, TOURNAMENT_DATES.nl.ko.map((d) => `${summer}-${d}`));
}

// Seeded bracket: 1–16, 8–9, … so the best meet late.
const BRACKET = { 16: [0, 15, 7, 8, 4, 11, 3, 12, 2, 13, 5, 10, 6, 9, 1, 14], 4: [0, 3, 1, 2], 2: [0, 1] };

function startKnockout(game, comp, seeds, dates) {
  comp.stage = 'ko';
  comp.koDates = dates;
  const order = (BRACKET[seeds.length] || seeds.map((_, i) => i)).map((i) => seeds[i]);
  comp.rounds = [];
  addKoRound(game, comp, order);
}

function addKoRound(game, comp, teams) {
  const index = comp.rounds.length;
  const name = KO_NAMES[teams.length] || `${teams.length} команд`;
  const date = comp.koDates[index];
  const ties = [];
  for (let i = 0; i < teams.length; i += 2) {
    const fixture = addFixture(game.season, { comp: comp.id, round: name, date, home: teams[i], away: teams[i + 1], neutral: true, ko: true });
    ties.push({ a: teams[i], b: teams[i + 1], fixture: fixture.id, winner: null });
  }
  comp.rounds.push({ name, ties });
}

function progressKnockout(game, comp) {
  const round = comp.rounds[comp.rounds.length - 1];
  for (const tie of round.ties) {
    const f = game.season.fixtures[tie.fixture];
    if (!f.result || tie.winner) continue;
    const [hg, ag] = f.result;
    tie.winner = hg > ag ? f.home : ag > hg ? f.away : (f.pens && f.pens[0] > f.pens[1] ? f.home : f.away);
  }
  if (round.ties.some((t) => !t.winner)) return;
  const winners = round.ties.map((t) => t.winner);
  if (winners.length === 1) {
    comp.winner = winners[0];
    comp.stage = 'done';
    game.intl.history = [...game.intl.history, { year: game.season.startYear, name: comp.name, winner: comp.winner }].slice(-40);
    announceWinner(game, comp);
    return;
  }
  addKoRound(game, comp, winners);
}

function announceWinner(game, comp) {
  const winner = game.clubs[comp.winner];
  if (comp.winner === game.userNationId) {
    game.manager.trophies = [...(game.manager.trophies || []), { year: game.season.startYear, name: comp.name, clubId: comp.winner }];
    addMessage(game, { type: 'season', title: `🏆 ${comp.name}: перемога!`, text: `Твоя збірна ${winner.name} виграла турнір!` });
    return;
  }
  if (comp.type !== 'finals') addMessage(game, { type: 'news', title: `🏆 ${comp.name}`, text: `Переможець — ${winner.name}.` });
}

// A drawn knockout match goes to penalties (called when the match ends).
export function settleNationalKnockout(fixture, rng) {
  if (!fixture.ko || fixture.pens || fixture.result[0] !== fixture.result[1]) return;
  let a = 0;
  let b = 0;
  for (let i = 0; i < 5; i += 1) { a += rng.chance(0.76) ? 1 : 0; b += rng.chance(0.76) ? 1 : 0; }
  while (a === b) { a += rng.chance(0.75) ? 1 : 0; b += rng.chance(0.75) ? 1 : 0; }
  fixture.pens = [a, b];
}

export function isNationalComp(game, compId) {
  return Boolean(game.intl?.comps?.[compId]);
}
