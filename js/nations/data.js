// National teams: UEFA members in the game (Russia is suspended), the rest
// of the world at World Cups (strength for generated squad fillers), hosts.
export const UEFA = ['FRA', 'ESP', 'ENG', 'GER', 'POR', 'NED', 'ITA', 'BEL', 'CRO', 'SUI', 'DEN', 'NOR', 'SWE', 'SRB', 'TUR', 'POL',
  'UKR', 'AUT', 'SCO', 'GRE', 'CZE', 'WAL', 'HUN', 'IRL', 'SVK', 'ROU', 'BIH', 'ALB', 'SVN', 'KOS', 'ISR', 'BUL', 'CYP', 'AZE',
  'GEO', 'FIN', 'ISL', 'KAZ', 'NIR', 'ARM', 'MKD', 'MNE', 'LTU', 'LVA', 'MDA', 'EST', 'BLR', 'LUX', 'FRO', 'MLT', 'LIE', 'GIB', 'AND', 'SMR'];

// Other confederations at the World Cup: level of generated fillers.
export const WORLD = {
  ARG: 84, BRA: 83, URU: 78, COL: 78, MAR: 78, JPN: 76, SEN: 76, MEX: 75, USA: 75, ECU: 75, NGA: 75, CIV: 75,
  ALG: 74, EGY: 73, CMR: 73, CAN: 73, PAR: 73, GHA: 72, TUN: 71, AUS: 71, KSA: 67,
};

export const WC_HOSTS = { 2026: ['USA', 'MEX', 'CAN'], 2030: ['ESP', 'POR', 'MAR'], 2034: ['KSA'] };

// Shirt colours for badges [background, text].
export const COLORS = {
  UKR: ['#FFD500', '#0057B7'], ENG: ['#FFFFFF', '#C8102E'], FRA: ['#002395', '#FFFFFF'], ESP: ['#C60B1E', '#FFC400'],
  GER: ['#FFFFFF', '#000000'], ITA: ['#0066CC', '#FFFFFF'], POR: ['#C8102E', '#046A38'], NED: ['#FF6200', '#FFFFFF'],
  BEL: ['#E30613', '#000000'], CRO: ['#FFFFFF', '#E30613'], BRA: ['#FFDF00', '#009739'], ARG: ['#75AADB', '#FFFFFF'],
  SCO: ['#0065BD', '#FFFFFF'], WAL: ['#C8102E', '#FFFFFF'], TUR: ['#E30A17', '#FFFFFF'], POL: ['#FFFFFF', '#DC143C'],
  DEN: ['#C60C30', '#FFFFFF'], SWE: ['#FECC00', '#006AA7'], NOR: ['#BA0C2F', '#FFFFFF'], SUI: ['#FF0000', '#FFFFFF'],
  USA: ['#002868', '#FFFFFF'], MEX: ['#006847', '#FFFFFF'], JPN: ['#000080', '#FFFFFF'], MAR: ['#C1272D', '#006233'],
};
