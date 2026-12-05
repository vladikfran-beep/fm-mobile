// Picking a starting XI and bench for a formation.
import { FORMATIONS, playerFit } from './formations.js';
import { weightedRating } from '../players.js';

export const BENCH_SIZE = 9;
// Fill the hardest-to-cover slots first.
const SLOT_ORDER = ['GK', 'CB', 'RB', 'LB', 'DM', 'ST', 'RW', 'LW', 'AM', 'CM'];

export function isAvailable(player) {
  return !player.injury && !(player.susp > 0);
}

export function slotRating(player, slotPos) {
  return weightedRating(slotPos, player.attrs) * playerFit(player, slotPos);
}

// Tired or out-of-form players are less likely to be picked.
function selectionScore(player, slotPos, bonus) {
  const condition = player.condition ?? 100;
  const freshness = condition >= 85 ? 1 : 0.75 + (condition / 100) * 0.25;
  return slotRating(player, slotPos) * freshness * (1 + (player.form || 0) * 0.004) * (bonus ? bonus(player) : 1);
}

// Fills empty (null) slots of `xi` with the best available players.
function fillSlots(xi, slots, pool, used, bonus = null) {
  const order = slots
    .map((pos, index) => ({ pos, index }))
    .filter(({ index }) => !xi[index])
    .sort((a, b) => SLOT_ORDER.indexOf(a.pos) - SLOT_ORDER.indexOf(b.pos));
  for (const { pos, index } of order) {
    let best = null;
    let bestScore = -1;
    for (const player of pool) {
      if (used.has(player.id)) continue;
      const score = selectionScore(player, pos, bonus);
      if (score > bestScore) { best = player; bestScore = score; }
    }
    if (best) { xi[index] = best.id; used.add(best.id); }
  }
}

function pickBench(rest, keep = []) {
  const kept = keep.filter((id) => rest.some((player) => player.id === id)).slice(0, BENCH_SIZE);
  const byRating = rest
    .filter((player) => !kept.includes(player.id))
    .sort((a, b) => weightedRating(b.pos, b.attrs) - weightedRating(a.pos, a.attrs));
  const hasKeeper = kept.some((id) => rest.find((player) => player.id === id)?.pos === 'GK');
  const keeper = hasKeeper ? null : byRating.find((player) => player.pos === 'GK');
  const others = byRating.filter((player) => player !== keeper);
  return [...kept, ...(keeper ? [keeper.id] : []), ...others.map((player) => player.id)].slice(0, BENCH_SIZE);
}

// `bonus(player)` optionally favours some players (youth rotation).
export function autoLineup(players, formationId, bonus = null) {
  const slots = FORMATIONS[formationId];
  const pool = players.filter(isAvailable);
  const xi = new Array(slots.length).fill(null);
  const used = new Set();
  fillSlots(xi, slots, pool, used, bonus);
  return { xi, bench: pickBench(pool.filter((player) => !used.has(player.id))) };
}

// Keeps the user's choices where possible and fills gaps left by injuries,
// suspensions or transfers.
export function repairLineup(lineup, formationId, players) {
  const slots = FORMATIONS[formationId];
  if (!lineup || !lineup.xi || lineup.xi.length !== slots.length) return autoLineup(players, formationId);
  const pool = players.filter(isAvailable);
  const available = new Set(pool.map((player) => player.id));
  const xi = lineup.xi.map((id) => (available.has(id) ? id : null));
  const used = new Set(xi.filter(Boolean));
  fillSlots(xi, slots, pool, used);
  return { xi, bench: pickBench(pool.filter((player) => !used.has(player.id)), lineup.bench || []) };
}

// The formation in which the club's best XI (whole squad, ignoring
// injuries) is strongest.
export function bestFormation(players, current = null) {
  const byId = new Map(players.map((p) => [p.id, p]));
  let best = current;
  let bestScore = -1;
  for (const formationId of Object.keys(FORMATIONS)) {
    const slots = FORMATIONS[formationId];
    const xi = new Array(slots.length).fill(null);
    fillSlots(xi, slots, players, new Set());
    const score = xi.reduce((sum, id, i) => sum + (id ? slotRating(byId.get(id), slots[i]) : 0), 0) + (formationId === current ? 2 : 0);
    if (score > bestScore) { best = formationId; bestScore = score; }
  }
  return best;
}
