// Moving the calendar forward: recovery between matches and playing a day.
import { daysBetween, addDays } from './dates.js';
import { fixturesOn } from './season.js';
import { simulateMatch } from '../engine/match.js';
import { createRng } from '../rng.js';
import { weeklyUpdate, intensityOf } from '../training.js';
import { staffStars, starEffect } from '../staff.js';
import { weeklyFinances } from '../economy.js';
import { weeklyTransfers } from '../transfers.js';
import { boardCheck } from '../board.js';
import { progressCompetitions } from '../cups/index.js';
import { contractReminder } from '../reminders.js';
import { youthIntakeDay } from '../academy.js';
import { playerTalks, checkPromises } from '../talks.js';
import { settlePress } from '../press.js';
import { midSeasonOffer } from '../jobs.js';
import { userFinances } from '../facilities.js';
import { transferDeadline } from '../deadline.js';
import { scoutWeek } from '../scouting.js';
import { nationalCallUps } from '../nations/index.js';
import { bestFormation } from '../engine/lineup.js';

const DAILY_RECOVERY = 7;

export function matchSeed(game, fixture) {
  return `${game.careerId}-m${fixture.id}`;
}

export function advanceTo(game, date) {
  const days = daysBetween(game.date, date);
  if (days > 0) passDays(game, days);
  game.date = date;
  runWeekly(game);
  transferDeadline(game);
  nationalCallUps(game);
}

function passDays(game, days) {
  const year = game.season.startYear;
  for (const club of Object.values(game.clubs)) {
    if (!club.playerIds) continue;
    const rate = DAILY_RECOVERY * (1 + starEffect(staffStars(game, club.id, 'fitness')) * 0.15) + intensityOf(club).recovery;
    for (const id of club.playerIds) recover(game.players[id], rate, days, year);
  }
}

function recover(player, rate, days, year) {
  const ageFactor = year - player.born >= 32 ? 0.8 : 1;
  player.condition = Math.min(100, (player.condition ?? 100) + rate * ageFactor * days);
  if (player.injury) {
    player.injury.days -= days;
    if (player.injury.days <= 0) player.injury = null;
  }
}

// Training, familiarity and morale once per game week.
function runWeekly(game) {
  if (!game.nextWeekly) game.nextWeekly = addDays(game.date, 7);
  while (game.date >= game.nextWeekly) {
    const rng = createRng(`${game.careerId}-week-${game.nextWeekly}`);
    weeklyUpdate(game, rng);
    weeklyFinances(game);
    userFinances(game);
    weeklyTransfers(game, rng);
    boardCheck(game);
    contractReminder(game);
    youthIntakeDay(game);
    playerTalks(game);
    checkPromises(game);
    settlePress(game);
    midSeasonOffer(game);
    scoutWeek(game);
    aiFormations(game);
    game.nextWeekly = addDays(game.nextWeekly, 7);
  }
}

// Plays every unplayed fixture of the date (the user's match must be played first).
export function playOtherMatches(game, date) {
  for (const fixture of fixturesOn(game, date)) {
    if (!fixture.result) simulateMatch(game, fixture, matchSeed(game, fixture));
  }
  progressCompetitions(game, date);
  game.lastDay = date;
  game.season.finished = game.season.fixtures.every((fixture) => fixture.result);
}

// AI coaches pick the formation that suits their squad best — re-checked
// when the squad changes.
function aiFormations(game) {
  for (const club of Object.values(game.clubs)) {
    if (club.id === game.userClubId || !club.playerIds || !club.tactics) continue;
    const key = squadKey(club.playerIds);
    if (club.formationKey === key) continue;
    club.formationKey = key;
    const players = club.playerIds.map((id) => game.players[id]);
    club.tactics.formation = bestFormation(players, club.tactics.formation);
  }
}

function squadKey(ids) {
  let hash = ids.length;
  for (const id of ids) {
    for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 1000000007;
  }
  return hash;
}
