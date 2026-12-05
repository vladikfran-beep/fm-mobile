// Competition names as they are officially called in 2026/27 (with title
// sponsors) and brand colours [background, text]. The emblems drawn in the
// game are original monograms (abbr) in these colours, not the real logos.
// A brand without `name` keeps the game's own (Ukrainian) name; `short` is
// how people usually say it, for tight rows; `motif` is the pattern on the
// league's shield.
export const LEAGUE_BRANDS = {
  eng1: { name: 'Premier League', short: 'Premier League', abbr: 'PL', motif: 'bend', colors: ['#3d0a49', '#05f08a'] },
  eng2: { name: 'Sky Bet Championship', short: 'Championship', abbr: 'CH', motif: 'chief', colors: ['#0d2b5c', '#ffffff'] },
  eng3: { name: 'Sky Bet League One', short: 'League One', abbr: 'L1', motif: 'chief', colors: ['#0d2b5c', '#e2e9f3'] },
  eng4: { name: 'Sky Bet League Two', short: 'League Two', abbr: 'L2', motif: 'chief', colors: ['#0d2b5c', '#c6d3e6'] },
  esp1: { name: 'LALIGA EA SPORTS', short: 'LALIGA', abbr: 'LL', motif: 'stripes', colors: ['#f0433a', '#ffffff'] },
  esp2: { name: 'LALIGA HYPERMOTION', short: 'Hypermotion', abbr: 'LH', motif: 'stripes', colors: ['#222222', '#f0433a'] },
  ita1: { name: 'Serie A Enilive', short: 'Serie A', abbr: 'SA', motif: 'chevron', colors: ['#0e2f74', '#ffd400'] },
  ita2: { name: 'Serie BKT', short: 'Serie B', abbr: 'SB', motif: 'chevron', colors: ['#1c1c1c', '#f5a400'] },
  ger1: { name: 'Bundesliga', short: 'Bundesliga', abbr: 'BL', motif: 'fess', colors: ['#d3010c', '#ffffff'] },
  ger2: { name: '2. Bundesliga', short: '2. Bundesliga', abbr: '2BL', motif: 'fess', colors: ['#8e0d12', '#ffffff'] },
  fra1: { name: "Ligue 1 McDonald's", short: 'Ligue 1', abbr: 'L1', motif: 'quarterly', colors: ['#101d3a', '#ffc72c'] },
  fra2: { name: 'Ligue 2 BKT', short: 'Ligue 2', abbr: 'L2', motif: 'quarterly', colors: ['#1f305c', '#f5a400'] },
  por1: { name: 'Liga Portugal Betclic', short: 'Liga Portugal', abbr: 'LP', motif: 'saltire', colors: ['#0c1c3a', '#e8172b'] },
  ned1: { name: 'VriendenLoterij Eredivisie', short: 'Eredivisie', abbr: 'ED', motif: 'bars', colors: ['#16245c', '#ffffff'] },
  bel1: { name: 'Jupiler Pro League', short: 'Pro League', abbr: 'JPL', motif: 'pale', colors: ['#c41230', '#ffffff'] },
  tur1: { name: 'Trendyol Süper Lig', short: 'Süper Lig', abbr: 'SL', motif: 'sun', colors: ['#f2761a', '#13213f'] },
  sco1: { name: 'William Hill Premiership', short: 'Premiership', abbr: 'WHP', motif: 'saltire', colors: ['#002a5f', '#ffcf00'] },
  ukr1: { name: 'Українська Прем\'єр-ліга', short: 'УПЛ', abbr: 'УПЛ', motif: 'chevron', colors: ['#0c3a82', '#ffd500'] },
  ukr2: { name: 'Перша ліга', short: 'Перша ліга', abbr: 'ПЛ', motif: 'pale', colors: ['#1b5fbf', '#ffe266'] },
};

// Domestic cups and super cups (by competition id), then the UEFA cups.
export const CUP_BRANDS = {
  cup_ENG: { name: 'Emirates FA Cup', short: 'FA Cup', abbr: 'FA', colors: ['#c8102e', '#ffffff'] },
  lcup_ENG: { name: 'Carabao Cup', abbr: 'CC', colors: ['#00843d', '#ffffff'] },
  super_ENG: { name: 'FA Community Shield', short: 'Community Shield', abbr: 'CS', colors: ['#9e0b22', '#ffffff'] },
  cup_ESP: { name: 'Copa del Rey', abbr: 'CR', colors: ['#7b1e2c', '#f2c94c'] },
  super_ESP: { name: 'Supercopa de España', abbr: 'SC', colors: ['#5c1622', '#f2c94c'] },
  cup_ITA: { name: 'Frecciarossa Coppa Italia', short: 'Coppa Italia', abbr: 'CI', colors: ['#b3121b', '#ffffff'] },
  super_ITA: { name: 'EA SPORTS FC Supercup', short: 'Supercoppa', abbr: 'SI', colors: ['#0e2f74', '#ffffff'] },
  cup_GER: { name: 'DFB-Pokal', abbr: 'DFB', colors: ['#1c1c1c', '#ffffff'] },
  super_GER: { name: 'DFL-Supercup', abbr: 'SC', colors: ['#d3010c', '#ffffff'] },
  cup_FRA: { name: 'Coupe de France', abbr: 'CF', colors: ['#002a8f', '#ffffff'] },
  super_FRA: { name: 'Trophée des Champions', abbr: 'TC', colors: ['#101d3a', '#ffc72c'] },
  cup_POR: { name: 'Taça de Portugal', abbr: 'TP', colors: ['#0b6b2e', '#ffffff'] },
  lcup_POR: { name: 'Taça da Liga', abbr: 'TL', colors: ['#0c1c3a', '#ffffff'] },
  super_POR: { name: 'Supertaça', abbr: 'ST', colors: ['#0b6b2e', '#ffd34d'] },
  cup_NED: { name: 'KNVB Beker', abbr: 'KB', colors: ['#f36c21', '#ffffff'] },
  super_NED: { name: 'Johan Cruijff Schaal', abbr: 'JC', colors: ['#16245c', '#f36c21'] },
  cup_BEL: { abbr: 'BC', colors: ['#c41230', '#ffd400'] },
  super_BEL: { abbr: 'SB', colors: ['#8f0d24', '#ffd400'] },
  cup_TUR: { name: 'Ziraat Türkiye Kupası', short: 'Türkiye Kupası', abbr: 'ZTK', colors: ['#e30a17', '#ffffff'] },
  super_TUR: { name: 'Süper Kupa', abbr: 'SK', colors: ['#13213f', '#f2761a'] },
  cup_SCO: { name: 'Scottish Cup', abbr: 'SC', colors: ['#0060b6', '#ffffff'] },
  lcup_SCO: { name: 'Scottish League Cup', abbr: 'LC', colors: ['#002a5f', '#ffcf00'] },
  cup_UKR: { name: 'BETON Кубок України', short: 'Кубок України', abbr: 'КУ', colors: ['#111111', '#ffd500'] },
  ucl: { abbr: 'ЛЧ', colors: ['#0b1a55', '#ffffff'] },
  uel: { abbr: 'ЛЄ', colors: ['#f26a00', '#151515'] },
  uecl: { abbr: 'ЛК', colors: ['#00b324', '#0b1d12'] },
};

export function brandOf(id) {
  return LEAGUE_BRANDS[id] || CUP_BRANDS[id] || null;
}

export function brandName(id, fallback) {
  return brandOf(id)?.name || fallback;
}

export function brandShort(id, fallback) {
  const brand = brandOf(id);
  return brand?.short || brand?.name || fallback;
}
