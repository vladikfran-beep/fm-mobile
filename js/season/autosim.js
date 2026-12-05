// Day-by-day simulation: the calendar moves one day at a time; the user's
// matches are played by the assistant, or the run stops right before them.
import { addDays } from './dates.js';
import { fixturesOn, userFixtureOn } from './season.js';
import { advanceTo, playOtherMatches, matchSeed } from './day.js';
import { simulateMatch } from '../engine/match.js';

// Inbox news worth stopping for: bids for the user's players, the board,
// players asking for a talk, job offers.
const STOP_TYPES = new Set(['offer', 'board', 'talk', 'job', 'deadline']);

export const AUTOSIM_MODES = {
  match: { label: 'До мого матчу', days: null },
  week: { label: 'Тиждень', days: 7 },
  month: { label: 'Місяць', days: 30 },
  season: { label: 'До кінця сезону', days: null },
};

export function autosimTarget(game, mode) {
  const days = AUTOSIM_MODES[mode].days;
  return days ? addDays(game.date, days) : null;
}

// One calendar day. Returns what happened and whether the run should stop.
export function stepDay(game, { playUser }) {
  const pendingToday = fixturesOn(game, game.date).some((f) => !f.result);
  const date = pendingToday ? game.date : addDays(game.date, 1);
  const fixture = userFixtureOn(game, date);
  if (fixture && !playUser) {
    advanceTo(game, date);
    return { date, fixture, stop: 'match' };
  }
  const lastMessage = game.nextMessageId || 0;
  advanceTo(game, date);
  let summary = null;
  if (fixture) {
    summary = simulateMatch(game, fixture, matchSeed(game, fixture));
    game.lastMatch = summary;
  }
  if (fixture || fixturesOn(game, date).some((f) => !f.result)) playOtherMatches(game, date);
  const event = (game.inbox || []).find((m) => m.id > lastMessage && STOP_TYPES.has(m.type)) || null;
  return { date, fixture, summary, event, stop: game.season.finished ? 'finished' : null };
}
