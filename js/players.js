// Player model. attrs (1–99): outfield [PAC, SHO, PAS, DRI, DEF, PHY];
// goalkeepers use the same slots as [DIV, HAN, KIC, REF, SPD, POS].
// Hidden: pot (potential 1–99), con (consistency 1–20), inj (injury proneness 1–20).

export const POSITIONS = ['GK', 'RB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST'];

export const POSITION_SHORT = {
  GK: 'ВР', RB: 'ПЗ', CB: 'ЦЗ', LB: 'ЛЗ', DM: 'ОП', CM: 'ЦП', AM: 'АП', RW: 'ПВ', LW: 'ЛВ', ST: 'НП',
};

export const POSITION_NAMES = {
  GK: 'Воротар', RB: 'Правий захисник', CB: 'Центральний захисник', LB: 'Лівий захисник',
  DM: 'Опорний півзахисник', CM: 'Центральний півзахисник', AM: 'Атакувальний півзахисник',
  RW: 'Правий вінгер', LW: 'Лівий вінгер', ST: 'Нападник',
};

export const POSITION_GROUPS = [
  { label: 'Воротарі', positions: ['GK'] },
  { label: 'Захисники', positions: ['RB', 'CB', 'LB'] },
  { label: 'Півзахисники', positions: ['DM', 'CM', 'AM'] },
  { label: 'Нападники', positions: ['RW', 'LW', 'ST'] },
];

export const ATTRIBUTE_NAMES = ['Швидкість', 'Удар', 'Пас', 'Дриблінг', 'Захист', 'Фізика'];
export const GK_ATTRIBUTE_NAMES = ['Стрибок', 'Ловля', 'Вибивання', 'Реакція', 'Швидкість', 'Позиція'];

// How much each attribute counts towards the overall rating, per position.
const WEIGHTS = {
  GK: [0.24, 0.22, 0.05, 0.25, 0.02, 0.22],
  CB: [0.1, 0, 0.08, 0.05, 0.5, 0.27],
  RB: [0.22, 0.02, 0.16, 0.12, 0.33, 0.15],
  LB: [0.22, 0.02, 0.16, 0.12, 0.33, 0.15],
  DM: [0.06, 0.04, 0.22, 0.1, 0.35, 0.23],
  CM: [0.08, 0.1, 0.32, 0.22, 0.14, 0.14],
  AM: [0.1, 0.2, 0.3, 0.3, 0.02, 0.08],
  RW: [0.25, 0.18, 0.17, 0.32, 0.02, 0.06],
  LW: [0.25, 0.18, 0.17, 0.32, 0.02, 0.06],
  ST: [0.18, 0.45, 0.07, 0.17, 0, 0.13],
};

export function weightedRating(pos, attrs) {
  return attrs.reduce((sum, value, index) => sum + value * WEIGHTS[pos][index], 0);
}

export function overall(player) {
  return Math.round(weightedRating(player.pos, player.attrs));
}

export function ageOf(player, seasonStartYear) {
  return seasonStartYear - player.born;
}

export function attributeNames(player) {
  return player.pos === 'GK' ? GK_ATTRIBUTE_NAMES : ATTRIBUTE_NAMES;
}

// Rating band for colouring numbers and bars.
export function ratingBand(value) {
  if (value >= 80) return 'r-top';
  if (value >= 70) return 'r-good';
  if (value >= 60) return 'r-mid';
  return 'r-low';
}

// Match rating (3–10) band.
export function matchRatingBand(rating) {
  if (rating >= 7.5) return 'r-top';
  if (rating >= 6.8) return 'r-good';
  if (rating >= 6.0) return 'r-mid';
  return 'r-low';
}

// 1–99 rating to half-stars 1..10 (0.5★–5★): 50 ≈ 0.5★, 85 ≈ 5★.
export function ratingToHalfStars(rating) {
  return Math.min(10, Math.max(1, Math.round((rating - 45) / 4)));
}

// Average of a club's best 16 senior players: club strength follows it between seasons.
export function squadAverage(game, club) {
  const ratings = club.playerIds.map((id) => game.players[id]).filter((p) => p && !p.youth).map(overall).sort((a, b) => b - a).slice(0, 16);
  return ratings.length ? ratings.reduce((sum, r) => sum + r, 0) / ratings.length : club.level;
}
