// Moving the calendar forward: recovery between matches and playing a day.
import { daysBetween } from './dates.js';
import { fixturesOn } from './season.js';
import { simulateMatch } from '../engine/match.js';

const DAILY_RECOVERY = 7;

export function matchSeed(game, fixture) {
  return `${game.careerId}-m${fixture.id}`;
}

export function advanceTo(game, date) {
  const days = daysBetween(game.date, date);
  if (days > 0) passDays(game, days);
  game.date = date;
}

function passDays(game, days) {
  const year = game.season.startYear;
  for (const player of Object.values(game.players)) {
    const ageFactor = year - player.born >= 32 ? 0.8 : 1;
    player.condition = Math.min(100, (player.condition ?? 100) + DAILY_RECOVERY * ageFactor * days);
    if (player.injury) {
      player.injury.days -= days;
      if (player.injury.days <= 0) player.injury = null;
    }
  }
}

// Plays every unplayed fixture of the date (the user's match must be played first).
export function playOtherMatches(game, date) {
  for (const fixture of fixturesOn(game, date)) {
    if (!fixture.result) simulateMatch(game, fixture, matchSeed(game, fixture));
  }
  game.lastDay = date;
  game.season.finished = game.season.fixtures.every((fixture) => fixture.result);
}
