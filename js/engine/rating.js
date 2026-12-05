// Match ratings (3.0–10.0) and form.
// Rating = share of successful actions + weighted contributions: goals and
// assists count extra, a goalkeeper's saves are weighted by how hard the
// shot was, penalty and one-on-one saves get a bonus and a clean sheet gives
// the biggest bonus to the keeper and a smaller one to defenders.
import { defenceSkill, midfieldSkill, attackSkill, keeperSkill } from './strength.js';

const DEFENDERS = new Set(['CB', 'RB', 'LB']);
const MIDFIELDERS = new Set(['DM', 'CM', 'AM']);
const EXPECTED_SUCCESS = 0.72;
const FORM_WEIGHTS = [0.35, 0.25, 0.18, 0.12, 0.1];
const MAX_FORM_STEP = 3;
// Defensive work is mostly invisible in events; the baseline evens positions out.
const POSITION_BASE = { GK: 0, CB: 0.6, RB: 0.4, LB: 0.4, DM: 0.3, CM: 0.2, AM: 0.05, RW: 0, LW: 0, ST: -0.1 };
const GOAL_BONUS = { CB: 1.3, RB: 1.3, LB: 1.3, DM: 1.1, CM: 1.1, AM: 1, RW: 1, LW: 1, ST: 0.9, GK: 1.3 };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round1 = (value) => Math.round(value * 10) / 10;

// Share of the player's actions (passes, duels, dribbles, saves) that worked.
export function successRate(rng, player, pos, ownPossession, opponentUnits) {
  const a = player.attrs;
  let skill;
  let versus;
  if (pos === 'GK') {
    skill = player.pos === 'GK' ? keeperSkill(a) : 35;
    versus = opponentUnits.attack;
  } else if (DEFENDERS.has(pos)) {
    skill = defenceSkill(a);
    versus = opponentUnits.attack;
  } else if (MIDFIELDERS.has(pos)) {
    skill = midfieldSkill(a);
    versus = opponentUnits.midfield;
  } else {
    skill = attackSkill(a);
    versus = opponentUnits.defence;
  }
  skill *= 1 + (player.form || 0) * 0.005;
  const value = EXPECTED_SUCCESS + (skill - versus) / 150 + (ownPossession - 0.5) * 0.15 + rng.spread(0.07);
  return clamp(value, 0.4, 0.95);
}

// s: per-player match stats; result: 'W' | 'D' | 'L'
export function playerRating(s, result) {
  let rating = 6 + POSITION_BASE[s.pos] + (s.success - EXPECTED_SUCCESS) * 8;
  rating += s.goals * GOAL_BONUS[s.pos];
  rating += s.assists * 0.65 + s.keyPasses * 0.12 + s.onTarget * 0.08;
  if (s.pos === 'GK') {
    rating += s.saves.reduce((sum, xg) => sum + 0.12 + xg * 1.6, 0);
    rating += s.pensSaved * 0.9 + s.oneOnOne * 0.35;
  }
  rating -= s.conceded * (s.pos === 'GK' ? 0.3 : DEFENDERS.has(s.pos) ? 0.15 : s.pos === 'DM' ? 0.08 : 0);
  if (s.conceded === 0 && s.minutes >= 60) {
    rating += s.pos === 'GK' ? 0.9 : DEFENDERS.has(s.pos) ? 0.5 : s.pos === 'DM' ? 0.25 : 0;
  }
  rating += result === 'W' ? 0.25 : result === 'L' ? -0.25 : 0;
  rating -= s.yellow ? 0.25 : 0;
  rating -= s.red ? 1.3 : 0;
  // A short cameo can't swing the rating much.
  rating = 6 + (rating - 6) * Math.min(1, s.minutes / 60);
  return round1(clamp(rating, 3, 10));
}

// Form −10..+10 from a weighted average of the last 5 ratings, at most ±3 per match.
export function updateForm(player, rating) {
  player.last5 = [rating, ...(player.last5 || [])].slice(0, 5);
  const weights = FORM_WEIGHTS.slice(0, player.last5.length);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const average = player.last5.reduce((sum, value, index) => sum + value * weights[index], 0) / total;
  const target = clamp((average - 6.6) * 5, -10, 10);
  const step = clamp(target - (player.form || 0), -MAX_FORM_STEP, MAX_FORM_STEP);
  player.form = round1(clamp((player.form || 0) + step, -10, 10));
}

// Players who don't play slowly drift back to neutral form.
export function decayForm(player) {
  player.form = round1((player.form || 0) * 0.85);
}
