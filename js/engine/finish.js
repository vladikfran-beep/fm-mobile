// End of a match: ratings, form, season stats, fatigue, injuries, cards.
import { successRate, playerRating, updateForm, decayForm } from './rating.js';
import { conditionAt } from './strength.js';
import { staffStars, starEffect } from '../staff.js';
import { settleFixture } from '../cups/knockout.js';
import { homeGate } from '../stadium.js';
import { settleNationalKnockout } from '../nations/competitions.js';

const YELLOWS_FOR_BAN = 5;

export function finishMatch(game, state) {
  const { home, away } = state;
  const homeShare = home.stats.possession / Math.max(1, state.minute);
  const summary = {
    fixtureId: state.fixture.id, comp: state.fixture.comp, date: state.fixture.date,
    home: home.clubId, away: away.clubId, score: [home.goals, away.goals],
    events: state.events, players: {}, motm: null,
    stats: {
      home: { ...home.stats, possession: Math.round(homeShare * 100), passPct: passAccuracy(home, homeShare) },
      away: { ...away.stats, possession: 100 - Math.round(homeShare * 100), passPct: passAccuracy(away, 1 - homeShare) },
    },
  };
  rateSide(game, state, home, away, homeShare, summary);
  rateSide(game, state, away, home, 1 - homeShare, summary);
  const ratings = Object.values(summary.players);
  summary.motm = ratings.reduce((best, p) => (p.rating > best.rating ? p : best), ratings[0]).id;
  game.players[summary.motm].stats.motm += 1;
  for (const side of [home, away]) applyToSquad(game, state, side);
  state.fixture.result = [home.goals, away.goals];
  settleFixture(game, state.fixture, state.rng);
  settleNationalKnockout(state.fixture, state.rng);
  summary.gate = homeGate(game, state.fixture);
  summary.pens = state.fixture.pens || null;
  return summary;
}

// Pass accuracy from the midfield's quality and the share of the ball.
function passAccuracy(side, share) {
  const midfield = side.units?.midfield ?? 65;
  return Math.round(Math.min(93, Math.max(60, 76 + (midfield - 65) * 0.5 + (share - 0.5) * 20)));
}

function rateSide(game, state, side, opponent, share, summary) {
  const result = side.goals > opponent.goals ? 'W' : side.goals < opponent.goals ? 'L' : 'D';
  const club = game.clubs[side.clubId];
  club.recent = [result, ...(club.recent || [])].slice(0, 5);
  club.played = (club.played || 0) + 1;
  for (const s of Object.values(side.ps)) {
    const player = game.players[s.id];
    s.minutes = Math.max(1, (s.outMin ?? state.minute) - s.inMin);
    s.success = successRate(state.rng, player, s.pos, share, opponent.units);
    s.rating = playerRating(s, result);
    summary.players[s.id] = {
      id: s.id, side: side === state.home ? 'home' : 'away', pos: s.pos, rating: s.rating,
      minutes: s.minutes, goals: s.goals, assists: s.assists, success: Math.round(s.success * 100),
    };
  }
}

function applyToSquad(game, state, side) {
  const club = game.clubs[side.clubId];
  const medic = 1 - starEffect(staffStars(game, side.clubId, 'medic')) * 0.3;
  for (const id of club.playerIds) {
    const player = game.players[id];
    const s = side.ps[id];
    if (!s) {
      if (club.national) continue;
      if (player.susp > 0) player.susp -= 1;
      decayForm(player);
      continue;
    }
    recordStats(player, s, statsCategory(game, state.fixture.comp));
    if (club.national) { player.caps = (player.caps || 0) + 1; player.intGoals = (player.intGoals || 0) + s.goals; }
    player.lastPlayed = state.fixture.date;
    updateForm(player, s.rating);
    const entry = { startCondition: player.condition ?? 100, inMin: s.inMin };
    player.condition = Math.max(20, Math.round(conditionAt(side, entry, s.inMin + s.minutes) - (ageOf(state, player) > 30 ? 3 : 0)));
    if (s.injured) player.injury = { days: Math.max(2, Math.round(injuryDays(state.rng) * medic)) };
    if (!club.national) applyCards(player, s);
  }
}

const ageOf = (state, player) => state.year - player.born;

// league | cup | europe | nation.
export function statsCategory(game, compId) {
  if (game.leagues[compId]) return 'league';
  if (game.intl?.comps?.[compId]) return 'nation';
  return game.competitions?.[compId]?.kind === 'europe' ? 'europe' : 'cup';
}

// All competitions, plus a split by category: [apps, mins, goals, assists, ratingSum].
function recordStats(player, s, category) {
  const stats = player.stats;
  stats.apps += 1;
  stats.mins += s.minutes;
  stats.goals += s.goals;
  stats.assists += s.assists;
  stats.ratingSum += s.rating;
  stats.split = stats.split || {};
  const row = stats.split[category] || (stats.split[category] = [0, 0, 0, 0, 0]);
  row[0] += 1; row[1] += s.minutes; row[2] += s.goals; row[3] += s.assists; row[4] += s.rating;
  if (category === 'league') {
    stats.lgApps = (stats.lgApps || 0) + 1;
    stats.lgGoals = (stats.lgGoals || 0) + s.goals;
    stats.lgAssists = (stats.lgAssists || 0) + s.assists;
  }
  if (s.conceded === 0 && s.minutes >= 60 && (s.pos === 'GK' || s.pos === 'CB' || s.pos === 'RB' || s.pos === 'LB')) {
    stats.cleanSheets += 1;
  }
}

function applyCards(player, s) {
  if (s.yellow && !s.red) {
    player.stats.yellow += 1;
    player.yc = (player.yc || 0) + 1;
    if (player.yc >= YELLOWS_FOR_BAN) {
      player.susp = (player.susp || 0) + 1;
      player.yc = 0;
    }
  }
  if (s.red) {
    player.stats.red += 1;
    player.susp = (player.susp || 0) + 1;
  }
}

function injuryDays(rng) {
  const roll = rng.next();
  if (roll < 0.6) return rng.int(3, 10);
  if (roll < 0.9) return rng.int(11, 30);
  return rng.int(31, 90);
}
