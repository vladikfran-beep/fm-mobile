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

// The positions on the pitch a player can be put on, as in Football
// Manager: x 0–100 left→right, y 0–100 own goal→opponent goal. Each place
// plays as one of the ten roles (a wing-back as a full-back, a wide
// midfielder as a winger).
const COLS = [12, 31, 50, 69, 88];
export const SPOTS = {
  GK: { pos: 'GK', x: 50, y: 6, label: 'ВР' },
  DL: { pos: 'LB', x: COLS[0], y: 22 }, DCL: { pos: 'CB', x: COLS[1], y: 22 }, DC: { pos: 'CB', x: COLS[2], y: 22 },
  DCR: { pos: 'CB', x: COLS[3], y: 22 }, DR: { pos: 'RB', x: COLS[4], y: 22 },
  WBL: { pos: 'LB', x: COLS[0], y: 38 }, DML: { pos: 'DM', x: COLS[1], y: 38 }, DMC: { pos: 'DM', x: COLS[2], y: 38 },
  DMR: { pos: 'DM', x: COLS[3], y: 38 }, WBR: { pos: 'RB', x: COLS[4], y: 38 },
  ML: { pos: 'LW', x: COLS[0], y: 54 }, MCL: { pos: 'CM', x: COLS[1], y: 54 }, MC: { pos: 'CM', x: COLS[2], y: 54 },
  MCR: { pos: 'CM', x: COLS[3], y: 54 }, MR: { pos: 'RW', x: COLS[4], y: 54 },
  AML: { pos: 'LW', x: COLS[0], y: 70 }, AMCL: { pos: 'AM', x: COLS[1], y: 70 }, AMC: { pos: 'AM', x: COLS[2], y: 70 },
  AMCR: { pos: 'AM', x: COLS[3], y: 70 }, AMR: { pos: 'RW', x: COLS[4], y: 70 },
  STCL: { pos: 'ST', x: COLS[1], y: 87 }, STC: { pos: 'ST', x: COLS[2], y: 87 }, STCR: { pos: 'ST', x: COLS[3], y: 87 },
};
export const SPOT_IDS = Object.keys(SPOTS);

// The places of each standard formation, in the order of FORMATIONS.
const PRESET_SPOTS = {
  '4-4-2': ['GK', 'DR', 'DCR', 'DCL', 'DL', 'MR', 'MCR', 'MCL', 'ML', 'STCR', 'STCL'],
  '4-3-3': ['GK', 'DR', 'DCR', 'DCL', 'DL', 'DMC', 'MCR', 'MCL', 'AMR', 'AML', 'STC'],
  '4-2-3-1': ['GK', 'DR', 'DCR', 'DCL', 'DL', 'DMR', 'DML', 'AMR', 'AMC', 'AML', 'STC'],
  '4-1-4-1': ['GK', 'DR', 'DCR', 'DCL', 'DL', 'DMC', 'MR', 'MCR', 'MCL', 'ML', 'STC'],
  '3-5-2': ['GK', 'DCR', 'DC', 'DCL', 'WBR', 'DMC', 'MCR', 'MCL', 'WBL', 'STCR', 'STCL'],
  '5-3-2': ['GK', 'DR', 'DCR', 'DC', 'DCL', 'DL', 'DMC', 'MCR', 'MCL', 'STCR', 'STCL'],
};

// A shape of the user's own: "C:GK.DR.DCR..." (the places of the eleven).
const CUSTOM = 'C:';

export function formationSpots(formationId) {
  if (formationId?.startsWith(CUSTOM)) {
    const spots = formationId.slice(CUSTOM.length).split('.');
    if (spots.length === 11 && spots.every((spot) => SPOTS[spot])) return spots;
  }
  return PRESET_SPOTS[formationId] || PRESET_SPOTS['4-4-2'];
}

// Roles of the eleven slots of any formation, standard or custom.
export function formationSlots(formationId) {
  return FORMATIONS[formationId] || formationSpots(formationId).map((spot) => SPOTS[spot].pos);
}

// A formation with one slot moved to another place; a standard id when the
// places come back to a standard shape.
export function moveSpot(formationId, slotIndex, spot) {
  const spots = [...formationSpots(formationId)];
  if (spots.includes(spot) || slotIndex === 0 || spot === 'GK') return formationId;
  spots[slotIndex] = spot;
  const preset = Object.keys(PRESET_SPOTS).find((id) => PRESET_SPOTS[id].join('.') === spots.join('.'));
  return preset || `${CUSTOM}${spots.join('.')}`;
}

// "4-2-3-1"-style name, counted line by line from defence to attack.
export function formationName(formationId) {
  if (FORMATIONS[formationId]) return formationId;
  const counts = new Map();
  for (const spot of formationSpots(formationId).slice(1)) counts.set(SPOTS[spot].y, (counts.get(SPOTS[spot].y) || 0) + 1);
  return [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([, n]) => n).join('-');
}

export const isCustomFormation = (formationId) => Boolean(formationId?.startsWith(CUSTOM));

export function slotCoordinates(formationId) {
  return formationSpots(formationId).map((spot) => ({ spot, pos: SPOTS[spot].pos, x: SPOTS[spot].x, y: SPOTS[spot].y }));
}
