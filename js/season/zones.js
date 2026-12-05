// Table zones: European places, promotion, play-offs, relegation.
// Domestic rules follow each league's real format; the lowest division of a
// country in the game has no relegation (the tier below is not modelled).
export const DOMESTIC_RULES = {
  eng1: { rel: [18, 20] },
  eng2: { promo: [1, 2], playoff: [3, 6], rel: [22, 24] },
  eng3: { promo: [1, 2], playoff: [3, 6], rel: [21, 24] },
  eng4: { promo: [1, 3], playoff: [4, 7] },
  esp1: { rel: [18, 20] },
  esp2: { promo: [1, 2], playoff: [3, 6] },
  ita1: { rel: [18, 20] },
  ita2: { promo: [1, 2], playoff: [3, 8] },
  ger1: { relplayoff: [16, 16], rel: [17, 18] },
  ger2: { promo: [1, 2], playoff: [3, 3] },
  fra1: { relplayoff: [16, 16], rel: [17, 18] },
  fra2: { promo: [1, 2], playoff: [3, 5] },
  ukr1: { relplayoff: [13, 14], rel: [15, 16] },
  ukr2: { promo: [1, 2], playoff: [3, 4] },
};

const LABELS = {
  ucl: 'Ліга чемпіонів',
  uel: 'Ліга Європи',
  uecl: 'Ліга конференцій',
  promo: 'Підвищення',
  playoff: 'Плей-оф за підвищення',
  relplayoff: 'Стикові матчі',
  rel: 'Виліт',
};

// Places in UCL / UEL / UECL by league position until the coefficient
// system assigns them (stage with European cups).
const DEFAULT_EURO = {
  ENG: [4, 1, 1], ITA: [4, 1, 1], ESP: [4, 1, 1], GER: [4, 1, 1], FRA: [4, 1, 1],
  NED: [2, 1, 1], POR: [2, 1, 1], BEL: [2, 1, 1], TUR: [2, 1, 1], SCO: [2, 1, 1], UKR: [1, 1, 1],
};

export function euroPlaces(game, league) {
  if (game.euroPlaces && game.euroPlaces[league.country]) return game.euroPlaces[league.country];
  return DEFAULT_EURO[league.country] || [0, 0, 0];
}

// { position: { kind, label } }
export function zonesFor(game, leagueId) {
  const league = game.leagues[leagueId];
  const zones = {};
  const mark = (from, to, kind) => {
    for (let position = from; position <= to; position += 1) zones[position] = { kind, label: LABELS[kind] };
  };
  if (league.tier === 1) {
    const [ucl, uel, uecl] = euroPlaces(game, league);
    mark(1, ucl, 'ucl');
    mark(ucl + 1, ucl + uel, 'uel');
    mark(ucl + uel + 1, ucl + uel + uecl, 'uecl');
  }
  for (const [kind, range] of Object.entries(DOMESTIC_RULES[leagueId] || {})) mark(range[0], range[1], kind);
  return zones;
}
