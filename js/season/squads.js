// End of season for players: potential re-assessment of experienced players by
// their form, injury proneness with age, retirements (some become coaches),
// returning loans, expiring contracts, academy graduates and the new intake.
import { overall, ratingToHalfStars } from '../players.js';
import { generateYouth, generateFreeAgents } from '../world/generate.js';
import { squadContext } from '../world/build.js';
import { baseWage, setClause } from '../economy.js';
import { youthQuality, starEffect, addStaff } from '../staff.js';
import { initPlayer, emptyStats } from './init.js';
import { worldDrift } from './balance.js';

const RETIRE = [[40, 1], [38, 0.7], [37, 0.5], [36, 0.35], [35, 0.2], [34, 0.1]];
const COACH_ROLE = { GK: 'gk', CB: 'defense', RB: 'defense', LB: 'defense', DM: 'tactics', CM: 'tactics', AM: 'attack', RW: 'attack', LW: 'attack', ST: 'attack' };

const ageIn = (player, year) => year - player.born;

// Experienced players: a great season raises the ceiling, a poor one lowers it.
export function reassessPotential(player, rng, year) {
  const age = ageIn(player, year);
  const ovr = overall(player);
  if (age >= 30 && rng.chance(0.6)) player.inj = Math.min(20, player.inj + 1);
  if (age >= 28 && player.stats.apps >= 10) {
    const average = player.stats.ratingSum / player.stats.apps;
    if (average >= 7.3) player.pot += rng.int(1, 3);
    else if (average >= 7.0) player.pot += rng.int(0, 1);
    else if (average < 6.3) player.pot -= rng.int(1, 2);
  }
  player.pot = Math.min(97, Math.max(player.pot, ovr));
}

function retirementChance(player, year) {
  const age = ageIn(player, year);
  const row = RETIRE.find(([from]) => age >= from);
  const weak = !player.clubId && age >= 33 ? 0.4 : 0;
  return Math.max(row ? row[1] : 0, weak);
}

// Removes retired players from the world; returns them (for messages).
export function retirePlayers(game, rng, year) {
  const retired = [];
  for (const player of Object.values(game.players)) {
    if (player.youth || !rng.chance(retirementChance(player, year))) continue;
    retired.push({ name: player.name, clubId: player.clubId, ovr: overall(player) });
    if (overall(player) >= 68 && rng.chance(0.3)) becomeCoach(game, rng, player, year);
    removePlayer(game, player);
  }
  return retired;
}

function becomeCoach(game, rng, player, year) {
  const stars = Math.max(2, Math.min(9, ratingToHalfStars(overall(player)) - 2 + rng.int(-1, 1)));
  const id = addStaff(game, rng, { role: COACH_ROLE[player.pos], stars, nat: player.nat, clubId: null, name: player.name, age: ageIn(player, year) });
  game.staffPool.push(id);
  game.staff[id].wage = Math.round(300 * stars ** 1.5 * 0.5);
}

function removePlayer(game, player) {
  if (player.clubId) {
    const club = game.clubs[player.clubId];
    club.playerIds = club.playerIds.filter((id) => id !== player.id);
  }
  delete game.players[player.id];
}

export function returnLoans(game) {
  for (const player of Object.values(game.players)) {
    if (!player.loan) continue;
    const from = game.clubs[player.loan.from];
    const at = game.clubs[player.clubId];
    at.playerIds = at.playerIds.filter((id) => id !== player.id);
    from.playerIds.push(player.id);
    player.clubId = from.id;
    player.loan = null;
  }
}

// AI clubs keep useful players; the user's unrenewed players leave for free.
export function expireContracts(game, rng, year) {
  const left = [];
  for (const player of Object.values(game.players)) {
    if (!player.clubId || !player.contract || player.contract.until > year) continue;
    const club = game.clubs[player.clubId];
    const age = ageIn(player, year);
    const useful = overall(player) >= club.level - 10;
    const keep = club.id !== game.userClubId && rng.chance(age <= 30 ? (useful ? 0.9 : 0.6) : age <= 33 ? 0.5 : 0.2);
    if (keep) {
      player.contract = { wage: baseWage(player, club.wageScale || 1), until: year + rng.int(1, 3) };
      continue;
    }
    if (club.id === game.userClubId) left.push(player.name);
    club.playerIds = club.playerIds.filter((id) => id !== player.id);
    player.clubId = null;
    player.contract = null;
    player.listed = false;
    game.freeAgents.push(player.id);
  }
  return left;
}

// Academy: 19-year-olds join the first team, new youngsters arrive.
export function academyIntake(game, rng, year) {
  for (const club of Object.values(game.clubs)) {
    for (const id of club.playerIds) {
      const player = game.players[id];
      if (player.youth && ageIn(player, year) >= 19) player.youth = false;
    }
    // The user's club picks its own graduates on youth intake day.
    if (club.id === game.userClubId) continue;
    const quality = starEffect(youthQuality(game, club.id));
    const ctx = { ...squadContext(game, club, year), level: club.level - 3 + Math.round(quality * 4 - worldDrift(game) * 2) };
    const count = club.background ? rng.int(1, 2) : rng.int(2, 3) + (quality > 0.3 ? 1 : 0);
    for (const fresh of generateYouth(rng, ctx).slice(0, count)) signNew(game, rng, club, fresh, year, 3);
  }
}

export function signNew(game, rng, club, data, year, years) {
  const id = `p${game.nextPlayerId}`;
  game.nextPlayerId += 1;
  const player = { id, ...data, clubId: club.id, loan: null, listed: false };
  initPlayer(player);
  player.contract = { wage: baseWage(player, club.wageScale || 1), until: year + years };
  setClause(player, club, rng, year);
  game.players[id] = player;
  club.playerIds.push(id);
  return player;
}

// Thin AI squads sign free agents (or new players) up to a working size.
export function refillSquads(game, rng, year) {
  for (const club of Object.values(game.clubs)) {
    const minimum = club.background ? 16 : club.id === game.userClubId ? 14 : 20;
    let seniors = club.playerIds.filter((id) => !game.players[id].youth).length;
    while (seniors < minimum) {
      const agent = game.freeAgents.map((id) => game.players[id])
        .filter((p) => p && Math.abs(overall(p) - club.level) <= 6 && ageIn(p, year) <= 32)
        .sort((a, b) => overall(b) - overall(a))[0];
      if (agent) {
        game.freeAgents = game.freeAgents.filter((id) => id !== agent.id);
        agent.clubId = club.id;
        club.playerIds.push(agent.id);
        agent.contract = { wage: baseWage(agent, club.wageScale || 1), until: year + rng.int(1, 3) };
      } else {
        const [data] = generateFreeAgents(rng, { ...squadContext(game, club, year), around: club.level - 5 - Math.round(worldDrift(game) * 2) }, 1);
        signNew(game, rng, club, data, year, rng.int(1, 3));
      }
      seniors += 1;
    }
  }
}

// Oversized AI squads let their least valuable seniors go; the free-agent
// pool keeps the best few hundred (the rest move to leagues outside the game).
export function trimSquads(game, year) {
  const value = (p) => overall(p) - Math.max(0, ageIn(p, year) - 29) * 2;
  for (const club of Object.values(game.clubs)) {
    if (club.id === game.userClubId) continue;
    const limit = club.background ? 24 : 30;
    const seniors = club.playerIds.map((id) => game.players[id]).filter((p) => !p.youth && !p.loan).sort((a, b) => value(a) - value(b));
    for (const player of seniors.slice(0, Math.max(0, club.playerIds.length - limit))) {
      club.playerIds = club.playerIds.filter((id) => id !== player.id);
      player.clubId = null;
      player.contract = null;
      game.freeAgents.push(player.id);
    }
  }
  const ranked = game.freeAgents.map((id) => game.players[id]).sort((a, b) => value(b) - value(a));
  for (const player of ranked.slice(300)) delete game.players[player.id];
  game.freeAgents = ranked.slice(0, 300).map((p) => p.id);
}

// Clean slate for the new season.
export function resetPlayers(game) {
  for (const player of Object.values(game.players)) {
    player.stats = emptyStats();
    player.seasonOvr = overall(player);
    player.talk = null;
    player.promise = null;
    player.yc = 0;
    player.condition = 100;
    player.form = Math.round((player.form || 0) * 0.4);
    player.morale = Math.round(60 + ((player.morale ?? 60) - 60) * 0.5);
    if (player.injury) {
      player.injury.days -= 40;
      if (player.injury.days <= 0) player.injury = null;
    }
  }
}
