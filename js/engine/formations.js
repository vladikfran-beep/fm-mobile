// Formations: slot positions in order GK → defence → midfield → attack.
// RW/LW in a four-man midfield play as wide midfielders; RB/LB in a
// back three play as wing-backs.
export const FORMATIONS = {
  '4-4-2': ['GK', 'RB', 'CB', 'CB', 'LB', 'RW', 'CM', 'CM', 'LW', 'ST', 'ST'],
  '4-3-3': ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'CM', 'CM', 'RW', 'LW', 'ST'],
  '4-2-3-1': ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'DM', 'RW', 'AM', 'LW', 'ST'],
  '4-1-4-1': ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'RW', 'CM', 'CM', 'LW', 'ST'],
  '3-5-2': ['GK', 'CB', 'CB', 'CB', 'RB', 'DM', 'CM', 'CM', 'LB', 'ST', 'ST'],
  '5-3-2': ['GK', 'RB', 'CB', 'CB', 'CB', 'LB', 'DM', 'CM', 'CM', 'ST', 'ST'],
};

export const FORMATION_IDS = Object.keys(FORMATIONS);

const RELATED = {
  GK: [],
  RB: ['LB', 'CB', 'RW'],
  LB: ['RB', 'CB', 'LW'],
  CB: ['DM', 'RB', 'LB'],
  DM: ['CM', 'CB'],
  CM: ['DM', 'AM'],
  AM: ['CM', 'RW', 'LW', 'ST'],
  RW: ['LW', 'AM', 'ST', 'RB'],
  LW: ['RW', 'AM', 'ST', 'LB'],
  ST: ['AM', 'RW', 'LW'],
};

// Nearly interchangeable roles (a playmaker in central midfield, a winger
// on the other flank, a full-back on the other side).
const CLOSE = { CM: ['DM', 'AM'], DM: ['CM'], AM: ['CM'], RW: ['LW'], LW: ['RW'], RB: ['LB'], LB: ['RB'] };

// How well a player of one position plays in a slot of another.
export function fitFactor(playerPos, slotPos) {
  if (playerPos === slotPos) return 1;
  if (playerPos === 'GK' || slotPos === 'GK') return 0.35;
  if (CLOSE[playerPos]?.includes(slotPos)) return 0.96;
  return RELATED[playerPos].includes(slotPos) ? 0.88 : 0.72;
}

// Fit of a particular player: learned positions count almost fully, a
// position being retrained counts in proportion to the progress.
export function playerFit(player, slotPos) {
  if (player.pos === slotPos) return 1;
  if (player.alt?.includes(slotPos)) return 0.98;
  const base = fitFactor(player.pos, slotPos);
  const retrain = player.retrain;
  return retrain && retrain.pos === slotPos ? base + (0.98 - base) * (retrain.pct / 100) : base;
}

// Pitch coordinates (x 0–100 left→right, y 0–100 own goal→opponent goal) for
// drawing; left-flank positions on the left, right-flank on the right.
const SIDE = { LB: 0, LW: 0, RB: 2, RW: 2 };

export function slotCoordinates(formationId) {
  const slots = FORMATIONS[formationId];
  const lines = formationId.split('-').map(Number);
  const coords = new Array(slots.length);
  coords[0] = { pos: slots[0], x: 50, y: 7 };
  let start = 1;
  lines.forEach((count, lineIndex) => {
    const y = 26 + (lineIndex * 62) / Math.max(1, lines.length - 1);
    const indices = Array.from({ length: count }, (_, i) => start + i)
      .sort((a, b) => (SIDE[slots[a]] ?? 1) - (SIDE[slots[b]] ?? 1) || a - b);
    indices.forEach((slotIndex, order) => {
      coords[slotIndex] = { pos: slots[slotIndex], x: count === 1 ? 50 : 12 + (order * 76) / (count - 1), y };
    });
    start += count;
  });
  return coords;
}
