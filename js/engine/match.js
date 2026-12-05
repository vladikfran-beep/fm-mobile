// Minute-by-minute match engine. A match can be stepped one minute at a time
// (live view, with substitutions and tactic changes in between) or run to the
// end at once (every other match of the day).
import { createRng } from '../rng.js';
import { formationSlots } from './formations.js';
import { repairLineup, autoLineup, isAvailable, slotRating } from './lineup.js';
import { sideUnits, conditionAt } from './strength.js';
import { finishMatch } from './finish.js';
import { tacticsQuality, staffStars, starEffect } from '../staff.js';
import { intensityOf } from '../training.js';
import { crowdBoost, expectedFill } from '../stadium.js';
import { captainOf, captainBoost, penaltyTaker, freeKickTaker, freeKickSkill, giveTeamTalk } from './setPieces.js';

const MAX_SUBS = 5;
const SHOT_WEIGHT = { GK: 0, CB: 0.75, RB: 0.6, LB: 0.6, DM: 0.65, CM: 1.5, AM: 2.6, RW: 2.6, LW: 2.6, ST: 2.6 };
const PASS_WEIGHT = { GK: 0.1, CB: 0.5, RB: 1.8, LB: 1.8, DM: 1, CM: 2.5, AM: 4, RW: 3.5, LW: 3.5, ST: 1.5 };
const CARD_WEIGHT = { GK: 0.3, CB: 1.4, RB: 1.2, LB: 1.2, DM: 1.5, CM: 1, AM: 0.8, RW: 0.7, LW: 0.7, ST: 0.8 };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function createMatch(game, fixture, seed) {
  const rng = createRng(seed);
  const state = {
    fixture, rng, minute: 0, end: 90 + rng.int(2, 6), finished: false, events: [],
    year: game.season.startYear, autoUser: false, home: null, away: null,
  };
  state.home = createSide(game, fixture.home, true, fixture.comp);
  state.away = createSide(game, fixture.away, false, fixture.comp);
  // The user's fans: a full stadium helps, an empty one does not.
  if (fixture.home === game.userClubId && !fixture.neutral && game.clubs[fixture.home].finance) {
    state.home.crowd = crowdBoost(expectedFill(game, game.clubs[fixture.home], game.clubs[fixture.away]));
  }
  refreshUnits(state, game);
  return state;
}

function createSide(game, clubId, isHome, compId) {
  const club = game.clubs[clubId];
  const tactics = { ...club.tactics };
  const players = club.playerIds.map((id) => game.players[id]);
  // The user's assistant can pick a fresh XI before every match (rotation).
  const lineup = club.autoPick || !club.lineup
    ? autoLineup(players, tactics.formation, youthBonus(game, club, compId))
    : repairLineup(club.lineup, tactics.formation, players);
  if (club.autoPick) club.lineup = lineup;
  const side = {
    clubId, isHome, tactics, user: clubId === game.userClubId || clubId === game.userNationId,
    slots: [...formationSlots(tactics.formation)],
    pitch: [], bench: lineup.bench.filter((id) => game.players[id] && isAvailable(game.players[id])),
    subsLeft: MAX_SUBS, goals: 0, units: null, ps: {},
    injuryRisk: (1 - starEffect(staffStars(game, clubId, 'fitness')) * 0.2) * intensityOf(club).risk,
    stats: { shots: 0, onTarget: 0, xg: 0, possession: 0, yellow: 0, red: 0, box: 0, outside: 0, big: 0, corners: 0, fouls: 0, offsides: 0, saves: 0 },
    captain: captainOf(game, club, lineup.xi), setPieces: club.setPieces || null, talkBoost: 0,
  };
  lineup.xi.forEach((id, slot) => { if (id) enterPitch(side, game.players[id], slot, 0); });
  return side;
}

// Rotation for youngsters (21 and under): AI coaches give them a chance in
// domestic cups; the user sets it on the lineup screen. The user's
// assistant also keeps promises of playing time.
function youthBonus(game, club, compId) {
  const user = club.id === game.userClubId;
  const level = user ? (club.youthChance ?? 0) : 1;
  const kind = game.leagues[compId] ? 'league' : game.competitions?.[compId]?.kind;
  const factor = kind === 'cup' ? 1 + 0.06 * level : kind === 'league' && level >= 2 ? 1.03 : 1;
  if (factor === 1 && !user) return null;
  const year = game.season.startYear;
  return (player) => (year - player.born <= 21 ? factor : 1) * (player.promise?.kind === 'minutes' ? 1.1 : 1);
}

function enterPitch(side, player, slot, minute) {
  const pos = side.slots[slot];
  side.pitch.push({ id: player.id, slot, pos, startCondition: player.condition ?? 100, inMin: minute });
  side.ps[player.id] = {
    id: player.id, pos, inMin: minute, outMin: null, goals: 0, assists: 0, keyPasses: 0, shots: 0,
    onTarget: 0, saves: [], pensSaved: 0, oneOnOne: 0, conceded: 0, yellow: 0, red: false, injured: false,
  };
}

function teamFactor(game, side) {
  const club = game.clubs[side.clubId];
  const familiarity = 0.96 + 0.06 * ((club.familiarity ?? 70) / 100);
  const momentum = (club.recent || []).reduce((sum, r) => sum + (r === 'W' ? 1 : r === 'L' ? -1 : 0), 0);
  return familiarity * (1 + momentum * 0.004) * (1 + (tacticsQuality(game, side.clubId) - 5) * 0.004)
    * (1 + (side.talkBoost || 0) + captainBoost(game, side, game.season.startYear));
}

export function refreshUnits(state, game) {
  for (const side of [state.home, state.away]) {
    const entries = side.pitch.map((entry) => ({
      player: game.players[entry.id], pos: entry.pos, condition: conditionAt(side, entry, state.minute),
    }));
    side.units = sideUnits(entries, teamFactor(game, side), side.tactics);
  }
}

function pick(rng, entries, weightOf) {
  const weighted = entries.map((entry) => [entry, Math.max(0, weightOf(entry))]).filter(([, w]) => w > 0);
  return weighted.length ? rng.weighted(weighted) : null;
}

function log(state, type, side, playerId, extra = {}) {
  state.events.push({ minute: state.minute, type, side: side === state.home ? 'home' : 'away', playerId, ...extra });
}

export function stepMinute(state, game) {
  if (state.finished) return [];
  state.minute += 1;
  const before = state.events.length;
  const { home, away } = state;
  const homeShare = possessionShare(home, away);
  home.stats.possession += homeShare;
  away.stats.possession += 1 - homeShare;
  attack(state, game, home, away, homeShare);
  attack(state, game, away, home, 1 - homeShare);
  discipline(state, game);
  injuries(state, game);
  for (const side of [home, away]) {
    if (!side.user || state.autoUser) aiSubstitutions(state, game, side);
  }
  if (state.minute % 10 === 0) refreshUnits(state, game);
  if (state.minute >= state.end) state.finished = true;
  return state.events.slice(before);
}

function possessionShare(home, away) {
  const homeMid = home.units.midfield * (1 - (away.tactics.pressing - 3) * 0.025);
  const awayMid = away.units.midfield * (1 - (home.tactics.pressing - 3) * 0.025);
  return homeMid ** 3 / (homeMid ** 3 + awayMid ** 3);
}

function attack(state, game, att, def, possession) {
  const tempo = 1 + ((att.tactics.tempo + def.tactics.tempo) / 2 - 3) * 0.06;
  const ratio = clamp(att.units.attack / Math.max(20, def.units.defence), 0.65, 1.5);
  const venue = state.fixture.neutral ? 1 : att.isHome ? 1.07 + (att.crowd || 0) : 0.95;
  const chance = 0.132 * Math.pow(possession / 0.5, 0.6) * Math.pow(ratio, 1.2) * tempo * venue;
  if (state.rng.chance(chance)) shoot(state, game, att, def, ratio);
}

function shoot(state, game, att, def, ratio) {
  const { rng } = state;
  const penalty = rng.chance(0.013);
  const freeKick = !penalty && rng.chance(0.06);
  const shooter = penalty ? penaltyTaker(game, att)
    : freeKick ? freeKickTaker(game, att)
      : pick(rng, att.pitch, (e) => SHOT_WEIGHT[e.pos] * (game.players[e.id].attrs[1] / 70));
  if (!shooter) return;
  const xg = penalty ? 0.78 : freeKick ? 0.07 : Math.min(0.9, (0.02 + rng.next() ** 2.5 * 0.3) * ratio ** 0.35);
  const finishing = freeKick ? freeKickSkill(game.players[shooter.id].attrs) : game.players[shooter.id].attrs[1];
  shotZone(att, xg, penalty);
  const pGoal = xg * clamp(1 + (finishing - 72) / 120 - (def.units.keeper - 72) / 110, 0.6, 1.5);
  const pTarget = Math.max(pGoal, clamp(0.28 + xg * 0.9 + (finishing - 72) / 250, 0.15, 0.85));
  att.ps[shooter.id].shots += 1;
  att.stats.shots += 1;
  att.stats.xg += xg;
  const roll = rng.next();
  if (roll < pGoal) return goal(state, game, att, def, shooter, penalty, freeKick);
  if (!penalty && rng.chance(0.4)) att.stats.corners += 1;
  if (roll < pTarget) return save(state, game, att, def, shooter, penalty, xg);
  if (penalty) log(state, 'penmiss', att, shooter.id);
  else if (!freeKick) keyPass(state, game, att, shooter.id, 0.45);
}

// Shot map: inside / outside the box, big chances.
function shotZone(att, xg, penalty) {
  if (penalty || xg >= 0.07) att.stats.box += 1;
  else att.stats.outside += 1;
  if (penalty || xg >= 0.18) att.stats.big += 1;
}

function keyPass(state, game, att, shooterId, probability) {
  if (!state.rng.chance(probability)) return null;
  const passer = pick(state.rng, att.pitch.filter((e) => e.id !== shooterId), (e) => PASS_WEIGHT[e.pos] * (game.players[e.id].attrs[2] / 70) ** 2);
  if (passer) att.ps[passer.id].keyPasses += 1;
  return passer;
}

function goal(state, game, att, def, shooter, penalty, freeKick = false) {
  att.goals += 1;
  att.stats.onTarget += 1;
  att.ps[shooter.id].goals += 1;
  att.ps[shooter.id].onTarget += 1;
  const passer = penalty || freeKick ? null : keyPass(state, game, att, shooter.id, 0.75);
  if (passer) att.ps[passer.id].assists += 1;
  for (const entry of def.pitch) def.ps[entry.id].conceded += 1;
  log(state, 'goal', att, shooter.id, { assistId: passer ? passer.id : null, penalty, freeKick });
}

function save(state, game, att, def, shooter, penalty, xg) {
  att.stats.onTarget += 1;
  att.ps[shooter.id].onTarget += 1;
  const keeper = def.pitch.find((e) => e.pos === 'GK');
  def.stats.saves += 1;
  if (keeper) {
    const s = def.ps[keeper.id];
    s.saves.push(xg);
    if (penalty) s.pensSaved += 1;
    else if (xg >= 0.3) s.oneOnOne += 1;
  }
  if (penalty) log(state, 'pensave', att, shooter.id, { keeperId: keeper ? keeper.id : null });
  else if (xg >= 0.25) log(state, 'bigsave', att, shooter.id, { keeperId: keeper ? keeper.id : null });
  if (!penalty) keyPass(state, game, att, shooter.id, 0.5);
}

function discipline(state, game) {
  const { rng } = state;
  for (const side of [state.home, state.away]) {
    if (rng.chance(0.12)) side.stats.fouls += 1;
    if (rng.chance(0.022)) side.stats.offsides += 1;
  }
  const straightRed = rng.chance(0.0008);
  if (!straightRed && !rng.chance(0.042)) return;
  const side = rng.chance(0.5) ? state.home : state.away;
  const entry = pick(rng, side.pitch, (e) => CARD_WEIGHT[e.pos]);
  if (!entry) return;
  const s = side.ps[entry.id];
  // Referees are lenient with players already on a yellow.
  if (!straightRed && s.yellow && !rng.chance(0.35)) return;
  if (straightRed || s.yellow) {
    s.red = true;
    side.stats.red += 1;
    removeFromPitch(side, entry, state.minute);
    log(state, 'red', side, entry.id, { second: !straightRed });
    refreshUnits(state, game);
  } else {
    s.yellow = 1;
    side.stats.yellow += 1;
    log(state, 'yellow', side, entry.id);
  }
}

function injuries(state, game) {
  for (const side of [state.home, state.away]) {
    if (state.rng.chance(0.00225 * side.injuryRisk)) injure(state, game, side);
  }
}

function injure(state, game, side) {
  const { rng } = state;
  const entry = pick(rng, side.pitch, (e) => {
    const player = game.players[e.id];
    const age = state.year - player.born;
    const ageRisk = age > 30 ? 1 + (age - 30) * 0.12 : 1;
    const tiredRisk = conditionAt(side, e, state.minute) < 60 ? 1.5 : 1;
    return (player.inj || 8) * ageRisk * tiredRisk;
  });
  if (!entry) return;
  side.ps[entry.id].injured = true;
  log(state, 'injury', side, entry.id);
  const replacement = bestBench(side, game, entry.pos);
  if (replacement && side.subsLeft > 0) substitute(state, game, side, entry.id, replacement.id);
  else {
    removeFromPitch(side, entry, state.minute);
    refreshUnits(state, game);
  }
}

function removeFromPitch(side, entry, minute) {
  side.ps[entry.id].outMin = minute;
  side.pitch = side.pitch.filter((e) => e !== entry);
}

export function bestBench(side, game, pos) {
  const candidates = side.bench.map((id) => game.players[id]).filter(Boolean);
  if (!candidates.length) return null;
  return candidates.reduce((best, p) => (slotRating(p, pos) > slotRating(best, pos) ? p : best));
}

function aiSubstitutions(state, game, side) {
  if (side.subsLeft === 0 || state.minute < 58 || !state.rng.chance(0.12)) return;
  const tired = side.pitch
    .filter((e) => e.pos !== 'GK')
    .map((e) => ({ e, condition: conditionAt(side, e, state.minute) }))
    .sort((a, b) => a.condition - b.condition)[0];
  if (!tired || (tired.condition > 72 && state.minute < 75)) return;
  const replacement = bestBench(side, game, tired.e.pos);
  if (replacement) substitute(state, game, side, tired.e.id, replacement.id);
}

export function substitute(state, game, side, outId, inId) {
  const entry = side.pitch.find((e) => e.id === outId);
  if (!entry || side.subsLeft <= 0 || !side.bench.includes(inId)) return false;
  removeFromPitch(side, entry, state.minute);
  side.bench = side.bench.filter((id) => id !== inId);
  side.subsLeft -= 1;
  enterPitch(side, game.players[inId], entry.slot, state.minute);
  log(state, 'sub', side, inId, { outId });
  refreshUnits(state, game);
  return true;
}

export function teamTalk(state, game, side, moment, talkId) {
  const text = giveTeamTalk(state, game, side, moment, talkId);
  refreshUnits(state, game);
  return text;
}

export function changeTactics(state, game, side, patch) {
  Object.assign(side.tactics, patch);
  refreshUnits(state, game);
}

export function simulateMatch(game, fixture, seed) {
  const state = createMatch(game, fixture, seed);
  state.autoUser = true;
  while (!state.finished) stepMinute(state, game);
  return finishMatch(game, state);
}

export { finishMatch };
