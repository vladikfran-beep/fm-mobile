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

// How well a player of one position plays in a slot of another.
export function fitFactor(playerPos, slotPos) {
  if (playerPos === slotPos) return 1;
  if (playerPos === 'GK' || slotPos === 'GK') return 0.35;
  return RELATED[playerPos].includes(slotPos) ? 0.9 : 0.75;
}

// Pitch coordinates (x 0–100 left→right, y 0–100 own goal→opponent goal) for drawing.
export function slotCoordinates(formationId) {
  const slots = FORMATIONS[formationId];
  const lines = formationId.split('-').map(Number);
  const coords = [{ x: 50, y: 6 }];
  let index = 1;
  lines.forEach((count, lineIndex) => {
    const y = 24 + (lineIndex * 66) / Math.max(1, lines.length - 1);
    for (let i = 0; i < count; i += 1) {
      coords.push({ x: count === 1 ? 50 : 12 + (i * 76) / (count - 1), y });
      index += 1;
    }
  });
  return slots.map((pos, i) => ({ pos, ...coords[i] }));
}
