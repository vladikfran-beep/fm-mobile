// Picking a starting XI and bench for a formation.
import { FORMATIONS, fitFactor } from './formations.js';
import { weightedRating } from '../players.js';

const BENCH_SIZE = 9;
// Fill the hardest-to-cover slots first.
const SLOT_ORDER = ['GK', 'CB', 'RB', 'LB', 'DM', 'ST', 'RW', 'LW', 'AM', 'CM'];

export function isAvailable(player) {
  return !player.injury && !(player.susp > 0);
}

export function slotRating(player, slotPos) {
  return weightedRating(slotPos, player.attrs) * fitFactor(player.pos, slotPos);
}

// Tired players are less likely to be picked.
function selectionScore(player, slotPos) {
  const condition = player.condition ?? 100;
  const freshness = condition >= 85 ? 1 : 0.75 + (condition / 100) * 0.25;
  return slotRating(player, slotPos) * freshness * (1 + (player.form || 0) * 0.004);
}

export function autoLineup(players, formationId) {
  const slots = FORMATIONS[formationId];
  const pool = players.filter(isAvailable);
  const order = slots
    .map((pos, index) => ({ pos, index }))
    .sort((a, b) => SLOT_ORDER.indexOf(a.pos) - SLOT_ORDER.indexOf(b.pos));
  const xi = new Array(slots.length).fill(null);
  const used = new Set();
  for (const { pos, index } of order) {
    let best = null;
    let bestScore = -1;
    for (const player of pool) {
      if (used.has(player.id)) continue;
      const score = selectionScore(player, pos);
      if (score > bestScore) { best = player; bestScore = score; }
    }
    if (best) { xi[index] = best.id; used.add(best.id); }
  }
  return { xi, bench: pickBench(pool.filter((player) => !used.has(player.id))) };
}

function pickBench(rest) {
  const byRating = [...rest].sort((a, b) => weightedRating(b.pos, b.attrs) - weightedRating(a.pos, a.attrs));
  const keeper = byRating.find((player) => player.pos === 'GK');
  const others = byRating.filter((player) => player !== keeper).slice(0, keeper ? BENCH_SIZE - 1 : BENCH_SIZE);
  return [...(keeper ? [keeper.id] : []), ...others.map((player) => player.id)];
}

// A saved lineup is usable only if every starter is still available.
export function validLineup(lineup, formationId, playersById, clubId) {
  if (!lineup || !lineup.xi || lineup.xi.length !== FORMATIONS[formationId].length) return false;
  return lineup.xi.every((id) => {
    const player = playersById[id];
    return player && player.clubId === clubId && isAvailable(player);
  });
}
