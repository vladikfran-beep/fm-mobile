// Player generator: realistic squads around a club's level, with names
// from the player's nationality.
import { NATIONS, NAME_POOL_FALLBACK } from '../../data/nations.js';
import { weightedRating } from '../players.js';

// Attribute shape per position relative to the overall rating.
const PROFILES = {
  GK: [2, 0, -10, 3, -25, 1],
  CB: [-8, -30, -12, -15, 4, 3],
  RB: [3, -22, -4, -4, 0, -3],
  LB: [3, -22, -4, -4, 0, -3],
  DM: [-8, -15, 0, -6, 2, 2],
  CM: [-5, -6, 3, 0, -10, -4],
  AM: [-1, -1, 2, 3, -30, -12],
  RW: [4, -2, -3, 3, -32, -12],
  LW: [4, -2, -3, 3, -32, -12],
  ST: [0, 4, -12, -2, -35, 0],
};

// [position, rating offset from club level]: starters, rotation, backups.
const FIRST_TEAM = [
  ['GK', 0], ['GK', -6], ['GK', -13],
  ['RB', 0], ['RB', -6], ['CB', 2], ['CB', 0], ['CB', -3], ['CB', -7], ['LB', 0], ['LB', -6],
  ['DM', 1], ['DM', -5], ['CM', 3], ['CM', 1], ['CM', -3], ['CM', -7], ['AM', 2], ['AM', -5],
  ['RW', 2], ['RW', -5], ['LW', 1], ['LW', -5], ['ST', 4], ['ST', -4],
];

// Smaller squads for clubs that only play European matches.
const COMPACT_TEAM = [
  ['GK', 0], ['GK', -8], ['RB', 0], ['CB', 2], ['CB', 0], ['CB', -5], ['LB', 0], ['DM', 1], ['CM', 3], ['CM', 0],
  ['CM', -5], ['AM', 2], ['RW', 1], ['LW', 1], ['ST', 4], ['ST', -3],
];

const YOUTH_POSITIONS = ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'CM', 'CM', 'AM', 'RW', 'LW', 'ST', 'ST'];
const YOUTH_COUNT = 5;
const ACADEMY_DOMESTIC_SHARE = 0.85;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// ctx: { country, foreign: [[nat, weight]], tier, level, startYear }
export function generateFirstTeam(rng, ctx) {
  return (ctx.compact ? COMPACT_TEAM : FIRST_TEAM).map(([pos, offset]) => {
    const age = offset >= 0 ? rng.int(22, 31) : rng.int(18, 34);
    const ovr = clamp(Math.round(ctx.level + offset + rng.spread(3)), 35, 92);
    return generatePlayer(rng, ctx, { pos, ovr, age, youth: false });
  });
}

export function generateYouth(rng, ctx) {
  return Array.from({ length: ctx.compact ? 2 : YOUTH_COUNT }, () => {
    const age = rng.int(16, 19);
    const ovr = clamp(ctx.level - rng.int(14, 24) + (age - 16) * 2, 32, 75);
    return generatePlayer(rng, ctx, { pos: rng.pick(YOUTH_POSITIONS), ovr, age, youth: true });
  });
}

// Real player row: [name, nat, pos, born, attrs, pot]
// Real player: [name, nat, pos, born, overall or [6 attributes], potential?].
// With an overall only, the attributes follow the position's profile.
export function playerFromData(rng, row, startYear) {
  const [name, nat, pos, born, rating, pot] = row;
  const attrs = Array.isArray(rating) ? [...rating] : buildAttributes(rng, pos, rating);
  const ovr = Array.isArray(rating) ? Math.round(rating.reduce((sum, value) => sum + value, 0) / 6) : rating;
  const potential = pot || Math.max(ovr, potentialFor(rng, ovr, startYear - born));
  return { name, nat, pos, born, attrs, pot: potential, con: rng.int(8, 18), inj: rng.int(3, 15), youth: false };
}

// Unattached players of all levels for the free-agent market.
export function generateFreeAgents(rng, ctx, count) {
  return Array.from({ length: count }, () => {
    const pos = rng.pick(FIRST_TEAM)[0];
    const ovr = ctx.around ? clamp(ctx.around + rng.int(-4, 3), 35, 90) : rng.int(48, 74);
    return generatePlayer(rng, ctx, { pos, ovr, age: rng.int(21, 34), youth: false });
  });
}

function generatePlayer(rng, ctx, { pos, ovr, age, youth }) {
  const nat = pickNationality(rng, ctx, youth);
  return {
    name: randomName(rng, nat),
    nat,
    pos,
    born: ctx.startYear - age,
    attrs: buildAttributes(rng, pos, ovr),
    pot: potentialFor(rng, ovr, age),
    con: rng.int(5, 18),
    inj: rng.int(3, 16),
    youth,
  };
}

function pickNationality(rng, ctx, youth) {
  const share = ctx.country.domestic[ctx.tier] ?? 0.7;
  const domestic = youth ? Math.max(share, ACADEMY_DOMESTIC_SHARE) : share;
  return rng.chance(domestic) ? ctx.country.id : rng.weighted(ctx.foreign);
}

export function randomName(rng, nat) {
  const pool = NATIONS[nat]?.first.length ? NATIONS[nat] : NATIONS[NAME_POOL_FALLBACK[nat] || 'ENG'];
  return `${rng.pick(pool.first)} ${rng.pick(pool.last)}`;
}

// Shape by position, then shift every attribute so the overall hits the target.
function buildAttributes(rng, pos, ovr) {
  const raw = PROFILES[pos].map((offset) => ovr + offset + rng.spread(5));
  const shift = ovr - weightedRating(pos, raw);
  return raw.map((value) => clamp(Math.round(value + shift), 15, 99));
}

function potentialFor(rng, ovr, age) {
  let headroom = 0;
  if (age <= 19) headroom = rng.int(10, 26);
  else if (age <= 22) headroom = rng.int(5, 18);
  else if (age <= 25) headroom = rng.int(1, 8);
  else if (age <= 28) headroom = rng.int(0, 3);
  return Math.min(94, ovr + headroom);
}

// A youngster found by the user's scouts abroad (nationality given).
export function generateProspect(rng, { nat, level, startYear }) {
  const age = rng.int(16, 18);
  const pos = rng.pick(YOUTH_POSITIONS);
  const ovr = clamp(level - rng.int(10, 20) + (age - 16) * 2, 38, 76);
  return { name: randomName(rng, nat), nat, pos, born: startYear - age, attrs: buildAttributes(rng, pos, ovr), pot: Math.min(94, ovr + rng.int(16, 28)), con: rng.int(5, 18), inj: rng.int(3, 16), youth: true };
}
