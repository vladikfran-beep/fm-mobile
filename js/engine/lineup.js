// Picking a starting XI and bench for a formation.
import { FORMATIONS, formationSlots, playerFit } from './formations.js';
import { weightedRating, POSITIONS } from '../players.js';

export const BENCH_SIZE = 9;

export function isAvailable(player) {
  return Boolean(player) && !player.injury && !(player.susp > 0);
}

export function slotRating(player, slotPos) {
  return weightedRating(slotPos, player.attrs) * playerFit(player, slotPos);
}

// Other positions where the player is nearly as good (rating at most
// `maxDrop` lower), best first: shown in brackets next to his position.
export function extraPositions(player, maxDrop = 3) {
  if (!player?.attrs) return [];
  const natural = Math.round(slotRating(player, player.pos));
  return POSITIONS
    .filter((pos) => pos !== player.pos && pos !== 'GK' && player.pos !== 'GK')
    .map((pos) => [pos, Math.round(slotRating(player, pos))])
    .filter(([, rating]) => rating >= natural - maxDrop)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([pos]) => pos);
}

// Tired or out-of-form players are less likely to be picked.
function selectionScore(player, slotPos, bonus) {
  const condition = player.condition ?? 100;
  const freshness = condition >= 85 ? 1 : 0.75 + (condition / 100) * 0.25;
  return slotRating(player, slotPos) * freshness * (1 + (player.form || 0) * 0.004) * (bonus ? bonus(player) : 1);
}

// Hungarian algorithm: the cheapest way to give each row its own column
// (rows <= columns). Returns the column of every row.
function assign(cost) {
  const n = cost.length;
  const m = cost[0].length;
  const u = new Array(n + 1).fill(0);
  const v = new Array(m + 1).fill(0);
  const p = new Array(m + 1).fill(0);
  const way = new Array(m + 1).fill(0);
  for (let i = 1; i <= n; i += 1) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(m + 1).fill(Infinity);
    const used = new Array(m + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= m; j += 1) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j += 1) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const result = new Array(n).fill(-1);
  for (let j = 1; j <= m; j += 1) if (p[j]) result[p[j] - 1] = j - 1;
  return result;
}

// Fills empty (null) slots of `xi` so that the XI as a whole is strongest:
// every player is weighed at the position he would actually play, so a star
// is not pushed into a slot where his rating drops while a natural sits out.
function fillSlots(xi, slots, pool, used, bonus = null) {
  const open = slots.map((pos, index) => ({ pos, index })).filter(({ index }) => !xi[index]);
  const free = pool.filter((player) => !used.has(player.id));
  if (!open.length || !free.length) return;
  const width = Math.max(open.length, free.length);
  // Missing players are columns that cost nothing: such a slot stays empty.
  const cost = open.map(({ pos }) => Array.from({ length: width }, (_, j) => (j < free.length ? -selectionScore(free[j], pos, bonus) : 0)));
  assign(cost).forEach((column, row) => {
    if (column < 0 || column >= free.length) return;
    xi[open[row].index] = free[column].id;
    used.add(free[column].id);
  });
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
  const slots = formationSlots(formationId);
  const pool = players.filter(isAvailable);
  const xi = new Array(slots.length).fill(null);
  const used = new Set();
  fillSlots(xi, slots, pool, used, bonus);
  return { xi, bench: pickBench(pool.filter((player) => !used.has(player.id))) };
}

// Keeps the user's choices where possible and fills gaps left by injuries,
// suspensions or transfers.
export function repairLineup(lineup, formationId, players) {
  const slots = formationSlots(formationId);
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
  const valid = players.filter(Boolean);
  const byId = new Map(valid.map((p) => [p.id, p]));
  let best = current;
  let bestScore = -1;
  const candidates = [...Object.keys(FORMATIONS), ...(current && !FORMATIONS[current] ? [current] : [])];
  for (const formationId of candidates) {
    const slots = formationSlots(formationId);
    const xi = new Array(slots.length).fill(null);
    fillSlots(xi, slots, valid, new Set());
    const score = xi.reduce((sum, id, i) => sum + (id ? slotRating(byId.get(id), slots[i]) : 0), 0) + (formationId === current ? 2 : 0);
    if (score > bestScore) { best = formationId; bestScore = score; }
  }
  return best;
}
