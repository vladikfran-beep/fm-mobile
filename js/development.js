// Player development: what drives weekly growth (age, minutes, coaches,
// academy, individual plan), individual attribute focus and position
// retraining.
import { overall, POSITION_SHORT } from './players.js';
import { fitFactor } from './engine/formations.js';
import { starEffect, trainingQuality, youthQuality } from './staff.js';
import { facilityBoost } from './facilities.js';
import { worldDrift } from './season/balance.js';

export const COACH_FOR = { GK: 'gk', CB: 'defense', RB: 'defense', LB: 'defense', DM: 'defense', CM: 'attack', AM: 'attack', RW: 'attack', LW: 'attack', ST: 'attack' };
const WEEKS_PER_SEASON = 40;
const OUTFIELD = ['RB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST'];

// Weekly growth parts. `base` is in overall points per week before the
// multipliers; older players get `decline` instead.
export function growthFactors(game, club, player, year) {
  const age = year - player.born;
  const gap = Math.max(0, player.pot - overall(player));
  const rate = age <= 21 ? 0.01 : age <= 23 ? 0.008 : age <= 28 ? 0.004 : 0;
  const drift = worldDrift(game);
  return {
    age,
    gap,
    base: gap * rate * Math.max(0.6, 1 - drift * 0.08),
    coach: (1 + starEffect(trainingQuality(game, club.id, COACH_FOR[player.pos])) * 0.35) * facilityBoost(club, 'training'),
    academy: age <= 21 ? (1 + starEffect(youthQuality(game, club.id)) * 0.3) * facilityBoost(club, 'academy') : 1,
    minutes: minutesFactor(club, player, age),
    plan: player.focus != null ? 1.1 : 1,
    decline: age >= 30 ? -(age - 29) * 0.03 * (1 + Math.max(0, drift) * 0.15) : 0,
  };
}

// Playing time helps most, but youngsters out of the XI still play for the
// reserves / U21 side, so they keep developing.
export function minutesShare(club, player) {
  return Math.min(1, (player.stats.mins || 0) / Math.max(90, (club.played || 0) * 90));
}

function minutesFactor(club, player, age) {
  const floor = age <= 21 ? 0.9 : 0.8;
  return floor + (1.3 - floor) * minutesShare(club, player);
}

export function weeklyGain(factors, intensityGain = 1, resting = false) {
  if (factors.base <= 0) return factors.decline;
  if (resting) return 0;
  return factors.base * factors.coach * factors.academy * factors.minutes * factors.plan * intensityGain;
}

// Expected rise of the overall over a whole season at the current pace (the
// gap to potential shrinks as the player grows).
export function expectedSeasonGrowth(factors) {
  const gain = weeklyGain(factors);
  if (gain <= 0 || !factors.gap) return Math.round(gain * WEEKS_PER_SEASON);
  const share = gain / factors.gap;
  return Math.round(factors.gap * (1 - (1 - share) ** WEEKS_PER_SEASON));
}

// --- Position retraining -------------------------------------------------

export function retrainOptions(player) {
  if (player.pos === 'GK') return [];
  return OUTFIELD.filter((pos) => pos !== player.pos && !(player.alt || []).includes(pos));
}

export function startRetrain(player, pos) {
  player.retrain = { pos, pct: 0 };
}

// Close roles take ~3 months, distant ones ~5; youngsters learn faster.
export function retrainStep(game, club, player, year) {
  const retrain = player.retrain;
  if (!retrain) return false;
  const age = year - player.born;
  const base = fitFactor(player.pos, retrain.pos) >= 0.88 ? 8 : 5;
  const ageFactor = age <= 23 ? 1.25 : age <= 29 ? 1 : 0.7;
  const coach = 1 + starEffect(trainingQuality(game, club.id, 'tactics')) * 0.3;
  retrain.pct = Math.min(100, retrain.pct + base * ageFactor * coach);
  if (retrain.pct < 100) return false;
  player.alt = [...(player.alt || []), retrain.pos].slice(-2);
  player.retrain = null;
  return true;
}

export function positionsText(player) {
  return [player.pos, ...(player.alt || [])].map((pos) => POSITION_SHORT[pos]).join(' / ');
}
