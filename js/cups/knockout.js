// Generic knockout: single matches or two legs, byes in the first round,
// penalties when level. Used by domestic cups, super cups and the European
// knockout rounds.
import { addFixture, fixturesOn } from '../season/season.js';
import { addDays } from '../season/dates.js';

export function roundName(clubCount) {
  return { 2: 'Фінал', 4: 'Півфінал', 8: 'Чвертьфінал', 16: '1/8 фіналу', 32: '1/16 фіналу', 64: '1/32 фіналу' }[clubCount] || `${clubCount} команд`;
}

function busyAround(game, clubIds, date) {
  for (const day of [addDays(date, -1), date, addDays(date, 1)]) {
    if (fixturesOn(game, day).some((f) => clubIds.includes(f.home) || clubIds.includes(f.away))) return true;
  }
  return false;
}

// Moves a tie by a day or two when one of the clubs already plays nearby.
export function freeDate(game, clubIds, preferred) {
  const earliest = addDays(game.date, 1);
  const base = preferred > game.date ? preferred : addDays(game.date, 3);
  for (const offset of [0, -1, 1, 2, -2, 3, 4, 5, 6]) {
    const date = addDays(base, offset);
    if (date >= earliest && !busyAround(game, clubIds, date)) return date;
  }
  return base;
}

// ties: [[a, b], ...]; for two legs the second club hosts the second leg.
export function scheduleRound(game, comp, name, ties, dates, neutral = false) {
  const round = { name, ties: [] };
  const roundIndex = comp.rounds.length;
  ties.forEach(([a, b], index) => {
    const tie = { a, b, fixtures: [], winner: null };
    const legs = dates.length === 1 ? 1 : 2;
    const ref = (leg) => ({ round: roundIndex, index, leg, legs });
    const first = freeDate(game, [a, b], dates[0]);
    tie.fixtures.push(addFixture(game.season, { comp: comp.id, round: name, date: first, home: a, away: b, neutral, tie: ref(1) }).id);
    if (legs === 2) {
      const second = freeDate(game, [a, b], dates[1] > first ? dates[1] : addDays(first, 7));
      tie.fixtures.push(addFixture(game.season, { comp: comp.id, round: name, date: second, home: b, away: a, tie: ref(2) }).id);
    }
    round.ties.push(tie);
  });
  comp.rounds.push(round);
  return round;
}

export function randomPairs(rng, clubIds) {
  const pool = [...clubIds];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const pairs = [];
  for (let i = 0; i + 1 < pool.length; i += 2) pairs.push([pool[i], pool[i + 1]]);
  return pairs;
}

export function aggregate(game, tie) {
  let goalsA = 0;
  let goalsB = 0;
  for (const id of tie.fixtures) {
    const f = game.season.fixtures[id];
    if (!f.result) continue;
    goalsA += f.home === tie.a ? f.result[0] : f.result[1];
    goalsB += f.home === tie.a ? f.result[1] : f.result[0];
  }
  return [goalsA, goalsB];
}

export function tieOf(game, fixture) {
  if (!fixture.tie) return null;
  return game.competitions[fixture.comp]?.rounds[fixture.tie.round]?.ties[fixture.tie.index] || null;
}

// After the deciding match of a tie: penalties when the aggregate is level.
export function settleFixture(game, fixture, rng) {
  const tie = tieOf(game, fixture);
  if (!tie || fixture.tie.leg !== fixture.tie.legs || tie.winner) return;
  const [goalsA, goalsB] = aggregate(game, tie);
  if (goalsA !== goalsB) {
    tie.winner = goalsA > goalsB ? tie.a : tie.b;
    return;
  }
  const homeWins = rng.chance(0.5 + (game.clubs[fixture.home].level - game.clubs[fixture.away].level) * 0.008);
  const [won, lost] = shootoutScore(rng);
  fixture.pens = homeWins ? [won, lost] : [lost, won];
  tie.winner = homeWins ? fixture.home : fixture.away;
}

function shootoutScore(rng) {
  if (rng.chance(0.2)) {
    const won = 6 + rng.int(0, 2);
    return [won, won - 1];
  }
  const won = rng.weighted([[3, 2], [4, 5], [5, 4]]);
  const lost = won === 3 ? rng.int(0, 1) : won - 1 - rng.int(0, 1);
  return [won, lost];
}

// Winner of a finished tie; ties decided before this code existed get settled here.
export function resolveTie(game, tie, rng) {
  const fixtures = tie.fixtures.map((id) => game.season.fixtures[id]);
  if (fixtures.some((f) => !f.result)) return null;
  if (!tie.winner) settleFixture(game, fixtures[fixtures.length - 1], rng);
  return tie.winner;
}

// Returns the winners of the current round once it is complete, else null.
export function finishRound(game, comp, rng) {
  const round = comp.rounds[comp.rounds.length - 1];
  if (!round) return null;
  const winners = [];
  for (const tie of round.ties) {
    if (!tie.winner) tie.winner = resolveTie(game, tie, rng);
    if (!tie.winner) return null;
    winners.push(tie.winner);
  }
  return winners;
}
