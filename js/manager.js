// The user's manager: 5 attributes in half-stars (1..10 = 0.5★..5★).
// The same star scale is used for every coach in the game.
export const STAR_MIN = 1;
export const STAR_MAX = 10;

export const MANAGER_ATTRIBUTES = [
  { id: 'tactics', label: 'Тактика', hint: 'Сила тактики і як швидко команда її засвоює' },
  { id: 'training', label: 'Тренування', hint: 'Швидкість росту гравців' },
  { id: 'motivation', label: 'Мотивація', hint: 'Мораль і вихід із поганих серій' },
  { id: 'youth', label: 'Молодь', hint: 'Розвиток гравців до 21 року і якість регенів' },
  { id: 'negotiation', label: 'Переговори', hint: 'Ціни трансферів, зарплати, згода гравців' },
];

// Values are for the 30-point pool and are scaled for smaller pools.
export const ARCHETYPES = [
  { id: 'balanced', label: 'Універсал', values: [6, 6, 6, 6, 6] },
  { id: 'tactician', label: 'Тактик', values: [9, 6, 5, 4, 6] },
  { id: 'motivator', label: 'Мотиватор', values: [5, 5, 9, 5, 6] },
  { id: 'mentor', label: 'Наставник', values: [5, 7, 5, 9, 4] },
  { id: 'dealer', label: 'Ділок', values: [5, 5, 6, 5, 9] },
];

const BASE_POOL = 30;

export const MODES = {
  free: {
    label: 'Вільний вибір',
    text: 'Будь-який клуб будь-якої країни. Відома репутація.',
    pool: 30,
    reputation: 60,
  },
  scratch: {
    label: 'З нуля',
    text: 'Невідомий тренер: тебе беруть лише скромні клуби. Репутацію заробляєш результатами.',
    pool: 20,
    reputation: 25,
  },
};

export function archetypeStars(archetypeId, modeId) {
  const archetype = ARCHETYPES.find((item) => item.id === archetypeId) || ARCHETYPES[0];
  const pool = MODES[modeId].pool;
  const values = archetype.values.map((value) => Math.max(STAR_MIN, Math.round((value * pool) / BASE_POOL)));
  balanceToPool(values, pool);
  return Object.fromEntries(MANAGER_ATTRIBUTES.map((attribute, index) => [attribute.id, values[index]]));
}

// Rounding can leave the sum off by a point or two; fix it on the strongest attribute.
function balanceToPool(values, pool) {
  for (let guard = 0; guard < 20; guard += 1) {
    const diff = pool - values.reduce((sum, value) => sum + value, 0);
    if (diff === 0) return;
    const index = values.indexOf(Math.max(...values));
    values[index] = Math.min(STAR_MAX, Math.max(STAR_MIN, values[index] + Math.sign(diff)));
  }
}

export function starsUsed(stars) {
  return Object.values(stars).reduce((sum, value) => sum + value, 0);
}

export function matchesArchetype(stars, archetypeId, modeId) {
  const preset = archetypeStars(archetypeId, modeId);
  return MANAGER_ATTRIBUTES.every((attribute) => preset[attribute.id] === stars[attribute.id]);
}

// "З нуля": which clubs would hire a manager with this reputation.
export function maxClubLevel(reputation) {
  return Math.round(50 + reputation * 0.4);
}

export function canManage(modeId, reputation, clubLevel) {
  return modeId === 'free' || clubLevel <= maxClubLevel(reputation);
}
