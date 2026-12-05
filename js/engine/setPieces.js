// Captain, penalty and free-kick takers, and team talks (pre-match and
// half-time) — small edges the user controls.
import { overall } from '../players.js';
import { motivationQuality, starEffect } from '../staff.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Free-kick skill: shooting, passing and dribbling (technique).
export const freeKickSkill = (attrs) => attrs[1] * 0.5 + attrs[2] * 0.3 + attrs[3] * 0.2;

// The chosen captain if he starts; otherwise the most experienced of the
// best starters.
export function captainOf(game, club, xiIds) {
  const ids = xiIds.filter(Boolean);
  if (club.captain && ids.includes(club.captain)) return club.captain;
  const year = game.season.startYear;
  const score = (id) => overall(game.players[id]) + (year - game.players[id].born) * 0.6;
  return ids.sort((a, b) => score(b) - score(a))[0] || null;
}

// Experienced captains lead better: +0.4 % … +1.2 % while on the pitch.
export function captainBoost(game, side, year) {
  if (!side.captain || !side.pitch.some((e) => e.id === side.captain)) return 0;
  const age = year - game.players[side.captain].born;
  return 0.004 + 0.008 * clamp((age - 21) / 10, 0, 1);
}

export function leadershipText(game, playerId) {
  const age = game.season.startYear - game.players[playerId].born;
  return age >= 30 ? 'висока' : age >= 25 ? 'добра' : 'низька';
}

function designated(side, key) {
  const id = side.setPieces?.[key];
  return id ? side.pitch.find((e) => e.id === id) : null;
}

export function penaltyTaker(game, side) {
  const outfield = side.pitch.filter((e) => e.pos !== 'GK');
  if (!outfield.length) return null;
  return designated(side, 'pen') || outfield.reduce((best, e) => (game.players[e.id].attrs[1] > game.players[best.id].attrs[1] ? e : best));
}

export function freeKickTaker(game, side) {
  const outfield = side.pitch.filter((e) => e.pos !== 'GK');
  if (!outfield.length) return null;
  const skill = (e) => freeKickSkill(game.players[e.id].attrs);
  return designated(side, 'fk') || outfield.reduce((best, e) => (skill(e) > skill(best) ? e : best));
}

// --- Team talks -----------------------------------------------------------

export const TEAM_TALKS = {
  pre: [['calm', 'Спокійно, граємо свою гру'], ['motivate', 'Це наш матч — віддайте все!'], ['demand', 'Від вас чекаю тільки перемоги']],
  half: [['calm', 'Тримаємо темп і план'], ['praise', 'Молодці, так і продовжуємо'], ['motivate', 'Ще 45 хвилин — ми можемо більше!'], ['demand', 'Так не годиться, вимагаю більшого!']],
};

const EFFECT = {
  favourite: { calm: 0.02, motivate: 0.01, demand: 0.025 },
  even: { calm: 0.01, motivate: 0.025, demand: 0.01 },
  underdog: { calm: 0.015, motivate: 0.03, demand: -0.02 },
  winning: { calm: 0.025, praise: 0.02, motivate: 0.01, demand: -0.015 },
  level: { calm: 0.01, praise: 0, motivate: 0.025, demand: 0.015 },
  losing: { calm: -0.01, praise: -0.02, motivate: 0.02, demand: 0.03 },
};

function situation(state, game, side, moment) {
  const opponent = side === state.home ? state.away : state.home;
  if (moment === 'pre') {
    const gap = game.clubs[side.clubId].level - game.clubs[opponent.clubId].level;
    return gap >= 4 ? 'favourite' : gap <= -4 ? 'underdog' : 'even';
  }
  return side.goals > opponent.goals ? 'winning' : side.goals < opponent.goals ? 'losing' : 'level';
}

// Sets the side's talk boost (team strength) until the next talk.
export function giveTeamTalk(state, game, side, moment, talkId) {
  let boost = EFFECT[situation(state, game, side, moment)][talkId] ?? 0;
  if (boost > 0) boost *= 1 + starEffect(motivationQuality(game, side.clubId)) * 0.4;
  boost += (state.rng.next() - 0.5) * 0.01;
  side.talkBoost = boost;
  side.talks = { ...(side.talks || {}), [moment]: talkId };
  return boost >= 0.02 ? 'Гравці надихнулися!' : boost > 0.005 ? 'Гравці налаштовані.' : boost > -0.008 ? 'Реакція стримана.' : 'Гравці знервовані.';
}
