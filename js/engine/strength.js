// Team strength by unit (goalkeeper, defence, midfield, attack) from the
// players on the pitch, their form, fatigue, morale and position fit.
import { fitFactor } from './formations.js';

// How much a slot contributes to each unit.
const DEFENCE_ROLE = { CB: 1, RB: 0.8, LB: 0.8, DM: 0.6, CM: 0.25 };
const MIDFIELD_ROLE = { DM: 1, CM: 1, AM: 1, RW: 0.5, LW: 0.5, RB: 0.3, LB: 0.3 };
const ATTACK_ROLE = { ST: 1, RW: 0.9, LW: 0.9, AM: 0.8, CM: 0.35, DM: 0.1, RB: 0.15, LB: 0.15 };
const WIDE = new Set(['RW', 'LW']);

export const defenceSkill = (a) => a[4] * 0.6 + a[5] * 0.25 + a[0] * 0.15;
export const midfieldSkill = (a) => a[2] * 0.45 + a[3] * 0.3 + a[5] * 0.1 + a[4] * 0.15;
export const attackSkill = (a) => a[1] * 0.4 + a[3] * 0.25 + a[0] * 0.2 + a[2] * 0.15;
export const keeperSkill = (a) => a[0] * 0.24 + a[1] * 0.22 + a[2] * 0.05 + a[3] * 0.25 + a[4] * 0.02 + a[5] * 0.22;

// Form ±5 %, fatigue up to −15 %, morale ±3 %, wrong position up to −25 %.
export function playerMultiplier(player, condition, slotPos) {
  const form = 1 + (player.form || 0) * 0.005;
  const fatigue = 0.85 + 0.15 * (Math.max(0, condition) / 100);
  const morale = 0.97 + ((player.morale ?? 50) / 100) * 0.06;
  return form * fatigue * morale * fitFactor(player.pos, slotPos);
}

function add(acc, weight, value) {
  if (!weight) return;
  acc.sum += weight * value;
  acc.weight += weight;
}

const average = (acc) => (acc.weight ? acc.sum / acc.weight : 30);

// entries: [{ player, pos, condition }]; tactics: { mentality, width, ... } 1..5
export function sideUnits(entries, teamFactor, tactics) {
  let keeper = 30;
  const defence = { sum: 0, weight: 0 };
  const midfield = { sum: 0, weight: 0 };
  const attack = { sum: 0, weight: 0 };
  for (const { player, pos, condition } of entries) {
    const mult = playerMultiplier(player, condition, pos);
    const a = player.attrs;
    if (pos === 'GK') {
      // An outfield player forced into goal is close to useless.
      keeper = player.pos === 'GK' ? keeperSkill(a) * mult : 35;
      continue;
    }
    const width = WIDE.has(pos) ? 1 + (tactics.width - 3) * 0.05 : 1;
    add(defence, DEFENCE_ROLE[pos], defenceSkill(a) * mult);
    add(midfield, MIDFIELD_ROLE[pos], midfieldSkill(a) * mult);
    add(attack, ATTACK_ROLE[pos], attackSkill(a) * mult * width);
  }
  const shortHanded = Math.pow(Math.min(11, entries.length) / 11, 0.8);
  const mentality = tactics.mentality - 3;
  return {
    keeper,
    defence: average(defence) * teamFactor * shortHanded * (1 - mentality * 0.035),
    midfield: average(midfield) * teamFactor * shortHanded,
    attack: average(attack) * teamFactor * shortHanded * (1 + mentality * 0.04),
  };
}

// Condition (0–100) of a player on the pitch at a given minute; pressing tires faster.
export function conditionAt(side, entry, minute) {
  const drain = 0.2 + (side.tactics.pressing - 3) * 0.03;
  return entry.startCondition - (minute - entry.inMin) * drain;
}
