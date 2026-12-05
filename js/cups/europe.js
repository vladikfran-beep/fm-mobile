// European competitions and UEFA coefficients.
// Places per association follow the real access list by five-year ranking:
// ranks 1–4: 4 Champions League clubs, rank 5: 3, rank 6: 2, ranks 7–10: the
// champion; two extra "European Performance Spots" for the two associations
// with the best last-season coefficient; titleholders qualify; the remaining
// places (qualifying rounds in reality) go to the strongest candidates.
import { ASSOCIATIONS, firstSeasonHistory } from '../../data/europe.js';
import { addFixture, fixturesOn } from '../season/season.js';
import { scheduleRound, randomPairs, finishRound } from './knockout.js';
import { pairings } from './draw.js';
import { seasonDate } from './domestic.js';
import { addMessage } from '../inbox.js';
import { formatMoney } from '../economy.js';

export const EURO = {
  ucl: { name: 'Ліга чемпіонів', matchdays: 8, day: 3, finalDay: 6, league: ['09-17', '10-01', '10-22', '11-05', '11-26', '12-10', '01-21', '01-28'],
    ko: [['02-18', '02-25'], ['03-11', '03-18'], ['04-08', '04-15'], ['04-29', '05-06'], ['05-30']],
    prize: { entry: 18.6e6, win: 2.1e6, draw: 0.7e6, round: 12e6 }, bonus: { entry: 6, round: 1.5 } },
  uel: { name: 'Ліга Європи', matchdays: 8, day: 4, finalDay: 3, league: ['09-25', '10-02', '10-23', '11-06', '11-27', '12-11', '01-22', '01-29'],
    ko: [['02-19', '02-26'], ['03-12', '03-19'], ['04-09', '04-16'], ['04-30', '05-07'], ['05-20']],
    prize: { entry: 4.3e6, win: 0.45e6, draw: 0.15e6, round: 2.5e6 }, bonus: { entry: 2, round: 1 } },
  uecl: { name: 'Ліга конференцій', matchdays: 6, day: 4, finalDay: 3, league: ['10-02', '10-23', '11-06', '11-27', '12-11', '12-18'],
    ko: [['02-19', '02-26'], ['03-12', '03-19'], ['04-09', '04-16'], ['04-30', '05-07'], ['05-27']],
    prize: { entry: 3.2e6, win: 0.4e6, draw: 0.13e6, round: 1.3e6 }, bonus: { entry: 1, round: 0.5 } },
};
const KO_NAMES = ['Плей-оф', '1/8 фіналу', 'Чвертьфінал', 'Півфінал', 'Фінал'];
const SIZE = 36;

export function initAssociations(game) {
  game.associations = {};
  for (const a of ASSOCIATIONS) {
    game.associations[a.code] = {
      code: a.code, name: a.name, iso: a.iso,
      history: [a.coefficients[0], a.coefficients[0], ...a.coefficients],
      points: 0, entrants: 0, divisor: 1,
    };
  }
  if (!game.lastSeason) game.lastSeason = firstSeasonHistory();
}

const sum = (values) => values.reduce((total, value) => total + value, 0);

export function liveCoefficient(association) {
  return association.entrants ? association.points / association.divisor : 0;
}

// live: the last four finished seasons plus the current one (what UEFA shows
// during a season); otherwise the last five finished seasons (access list).
export function coefficientTotal(association, live = true) {
  return live ? sum(association.history.slice(-4)) + liveCoefficient(association) : sum(association.history.slice(-5));
}

export function associationRanking(game, live = true) {
  return Object.values(game.associations)
    .sort((a, b) => coefficientTotal(b, live) - coefficientTotal(a, live))
    .map((a) => a.code);
}

// Places a domestic table shows for next season (cup winners aside).
export function placesByRank(index) {
  if (index < 4) return [4, 1, 1];
  if (index === 4) return [3, 1, 1];
  if (index === 5) return [2, 1, 1];
  return index < 20 ? [1, 1, 1] : [1, 0, 1];
}

// Real number of European entrants of an association by rank: the divisor
// of its season coefficient (qualifying rounds are not played in the game).
const entrantsByRank = (index) => (index < 6 ? 7 : index < 15 ? 5 : 4);

// Domestic finishing order of last season (top division), strongest first.
function domesticOrder(game, code) {
  return (game.lastSeason.standings[code] || []).filter((id) => game.clubs[id]);
}

function allocate(game, rng) {
  const ranking = associationRanking(game, false);
  const taken = new Set();
  const lists = { ucl: [], uel: [], uecl: [] };
  const take = (comp, id) => {
    if (!id || taken.has(id) || !game.clubs[id]) return false;
    lists[comp].push(id);
    taken.add(id);
    return true;
  };
  const next = (code) => domesticOrder(game, code).find((id) => !taken.has(id));
  const untaken = (code, count) => domesticOrder(game, code).filter((id) => !taken.has(id)).slice(0, count);
  const holders = game.lastSeason.europe;
  take('ucl', holders.ucl);
  take('ucl', holders.uel);
  ranking.forEach((code, i) => {
    const places = i < 4 ? 4 : i === 4 ? 3 : i === 5 ? 2 : i < 10 ? 1 : 0;
    for (let k = 0; k < places; k += 1) take('ucl', next(code));
  });
  for (const code of performanceSpots(game)) take('ucl', next(code));
  fill(game, rng, lists.ucl, taken, ranking.flatMap((code, i) => (i >= 4 ? [next(code)] : [])));
  take('uel', holders.uecl);
  ranking.slice(0, 6).forEach((code) => take('uel', cupWinner(game, code)) || take('uel', next(code)));
  ranking.slice(0, 5).forEach((code) => take('uel', next(code)));
  fill(game, rng, lists.uel, taken, ranking.slice(0, 30).flatMap((code) => [cupWinner(game, code), ...untaken(code, 2)]));
  ranking.slice(0, 5).forEach((code) => take('uecl', next(code)));
  fill(game, rng, lists.uecl, taken, ranking.flatMap((code) => untaken(code, 3)));
  // A draw needs exactly 36 clubs: top up from anywhere if candidates ran out.
  for (const list of Object.values(lists)) fill(game, rng, list, taken, ranking.flatMap((code) => untaken(code, 99)));
  return lists;
}

function cupWinner(game, code) {
  const id = game.lastSeason.cupWinners[code];
  return id && game.clubs[id] ? id : null;
}

// Two associations with the best coefficient last season.
export function performanceSpots(game) {
  return Object.values(game.associations).sort((a, b) => b.history[b.history.length - 1] - a.history[a.history.length - 1]).slice(0, 2).map((a) => a.code);
}

function fill(game, rng, list, taken, candidates) {
  const pool = [...new Set(candidates.filter((id) => id && !taken.has(id) && game.clubs[id]))]
    .map((id) => ({ id, score: game.clubs[id].level + rng.next() * 8 }))
    .sort((a, b) => b.score - a.score);
  for (const { id } of pool) {
    if (list.length >= SIZE) break;
    list.push(id);
    taken.add(id);
  }
}

export function setupEurope(game, rng) {
  const preset = game.lastSeason.entrants;
  const lists = preset
    ? Object.fromEntries(Object.entries(preset).map(([id, clubs]) => [id, clubs.filter((clubId) => game.clubs[clubId])]))
    : allocate(game, rng);
  delete game.lastSeason.entrants;
  const ranking = associationRanking(game, false);
  for (const a of Object.values(game.associations)) {
    a.points = 0;
    a.entrants = 0;
    a.divisor = entrantsByRank(ranking.indexOf(a.code));
  }
  for (const [id, clubs] of Object.entries(lists)) {
    const config = EURO[id];
    const comp = { id, name: config.name, kind: 'europe', clubs, stage: 'league', rounds: [], winner: null };
    game.competitions[id] = comp;
    const year = game.season.startYear;
    const dates = config.league.map((md) => seasonDate(year, md, config.day));
    pairings(game, rng, clubs, config.matchdays).forEach((pairs, md) => {
      for (const [home, away] of pairs) addFixture(game.season, { comp: id, round: md + 1, date: dates[md], home, away });
    });
    for (const clubId of clubs) {
      const association = game.associations[game.clubs[clubId].country];
      if (association) { association.entrants += 1; association.points += config.bonus.entry; }
      addClubPoints(game, clubId, config.bonus.entry);
      award(game, clubId, config.prize.entry, `${config.name}: стартові призові`);
    }
  }
  for (const a of Object.values(game.associations)) a.divisor = Math.max(a.divisor, a.entrants);
}

// UEFA prize money: to the balance, and most of it to the transfer budget.
function award(game, clubId, amount, title = null) {
  const finance = game.clubs[clubId].finance;
  if (!finance || !amount) return;
  finance.balance += amount;
  finance.transferBudget += amount * 0.6;
  finance.season.prizes += amount;
  finance.season.euro = (finance.season.euro || 0) + amount;
  if (title && clubId === game.userClubId) {
    addMessage(game, { type: 'news', title: `💶 ${title}`, text: `Клуб отримав ${formatMoney(amount)} призових УЄФА (60% — у трансферний бюджет).`, data: { route: '/finance' } });
  }
}

// Coefficient points and prize money for European results of a day.
export function processEuropeanDay(game, date) {
  for (const fixture of fixturesOn(game, date)) {
    const config = EURO[fixture.comp];
    if (!config || !fixture.result || fixture.counted) continue;
    fixture.counted = true;
    const [hg, ag] = fixture.result;
    for (const [clubId, own, other] of [[fixture.home, hg, ag], [fixture.away, ag, hg]]) {
      const association = game.associations[game.clubs[clubId].country];
      const points = own > other ? 2 : own === other ? 1 : 0;
      if (association) association.points += points;
      addClubPoints(game, clubId, points);
      award(game, clubId, own > other ? config.prize.win : own === other ? config.prize.draw : 0);
    }
  }
}

export function europeTable(game, compId) {
  const comp = game.competitions[compId];
  const rows = Object.fromEntries(comp.clubs.map((id) => [id, { clubId: id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  for (const id of game.season.byComp[compId] || []) {
    const f = game.season.fixtures[id];
    if (!f.result || typeof f.round !== 'number') continue;
    for (const [clubId, own, other] of [[f.home, f.result[0], f.result[1]], [f.away, f.result[1], f.result[0]]]) {
      const row = rows[clubId];
      row.p += 1; row.gf += own; row.ga += other;
      if (own > other) { row.w += 1; row.pts += 3; } else if (own === other) { row.d += 1; row.pts += 1; } else row.l += 1;
    }
  }
  return Object.values(rows).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || game.clubs[b.clubId].level - game.clubs[a.clubId].level);
}

export function progressEurope(game, comp, rng) {
  if (comp.winner) return;
  const config = EURO[comp.id];
  const year = game.season.startYear;
  const koDates = (index) => config.ko[index].map((md) => seasonDate(year, md, index === 4 ? config.finalDay : config.day));
  if (comp.stage === 'league') {
    const leagueFixtures = (game.season.byComp[comp.id] || []).map((id) => game.season.fixtures[id]);
    if (leagueFixtures.some((f) => !f.result)) return;
    const table = europeTable(game, comp.id).map((row) => row.clubId);
    comp.stage = 'ko';
    comp.top8 = table.slice(0, 8);
    comp.top8.forEach((id) => roundBonus(game, id, config));
    const playoff = Array.from({ length: 8 }, (_, i) => [table[23 - i], table[8 + i]]);
    scheduleRound(game, comp, KO_NAMES[0], playoff, koDates(0));
    return;
  }
  const winners = finishRound(game, comp, rng);
  if (!winners) return;
  const index = comp.rounds.length;
  winners.forEach((id) => roundBonus(game, id, config));
  if (winners.length === 1) {
    comp.winner = winners[0];
    const final = comp.rounds[index - 1].ties[0];
    comp.runnerUp = final.a === comp.winner ? final.b : final.a;
    addMessage(game, { type: 'season', title: comp.name, text: `Переможець — ${game.clubs[comp.winner].name}!` });
    return;
  }
  if (index === 1) {
    const draw = randomPairs(rng, winners).flat();
    scheduleRound(game, comp, KO_NAMES[1], comp.top8.map((id, i) => [draw[i], id]), koDates(1));
    return;
  }
  const final = winners.length === 2;
  scheduleRound(game, comp, KO_NAMES[index], randomPairs(rng, winners), final ? koDates(4) : koDates(index), final);
}

function roundBonus(game, clubId, config) {
  const association = game.associations[game.clubs[clubId].country];
  if (association) association.points += config.bonus.round;
  addClubPoints(game, clubId, config.bonus.round);
  award(game, clubId, config.prize.round, `${config.name}: вихід у наступний раунд`);
  if (clubId === game.userClubId) game.manager.reputation = Math.min(100, game.manager.reputation + 1);
}

// End of season: store the season coefficient of every association.
export function closeCoefficients(game) {
  for (const association of Object.values(game.associations)) {
    const season = liveCoefficient(association);
    association.history = [...association.history, Math.round(season * 1000) / 1000].slice(-5);
    association.points = 0;
    association.entrants = 0;
  }
  for (const club of Object.values(game.clubs)) {
    if (!club.coef) continue;
    club.coef.history = [...club.coef.history, club.coef.live].slice(-5);
    club.coef.live = 0;
  }
}

// --- Club coefficients (points from the start of the career) --------------

function addClubPoints(game, clubId, points) {
  const club = game.clubs[clubId];
  if (!club || !points) return;
  club.coef = club.coef || { live: 0, history: [] };
  club.coef.live += points;
}

// live: four finished seasons + the current one; start: five finished
// seasons. As at UEFA, never below 20 % of the association's coefficient.
export function clubCoefficient(game, club, live = true) {
  const coef = club.coef;
  const own = !coef ? 0 : live ? sum(coef.history.slice(-4)) + coef.live : sum(coef.history.slice(-5));
  const association = game.associations[club.country];
  return Math.max(own, association ? coefficientTotal(association, live) * 0.2 : 0);
}

// Domestic order of associations that are not played: strength plus luck.
export function backgroundStandings(game, rng) {
  const byCountry = {};
  for (const club of Object.values(game.clubs)) {
    if (club.background) (byCountry[club.country] = byCountry[club.country] || []).push(club);
  }
  const standings = {};
  for (const [code, clubs] of Object.entries(byCountry)) {
    standings[code] = clubs.map((club) => ({ id: club.id, score: club.level + rng.spread(6) }))
      .sort((a, b) => b.score - a.score).map((row) => row.id);
  }
  return standings;
}
