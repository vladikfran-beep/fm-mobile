// The user's ground: capacity, ticket prices, attendance and gate income,
// stadium expansion. AI clubs keep the flat revenue model.
import { niceAmount } from './economy.js';
import { addDays } from './season/dates.js';

export const PRICE_LEVELS = [
  { factor: 0.7, label: 'Дуже низькі' },
  { factor: 0.85, label: 'Низькі' },
  { factor: 1, label: 'Звичайні' },
  { factor: 1.15, label: 'Високі' },
  { factor: 1.3, label: 'Дуже високі' },
];
export const GATE_SHARE = 0.25;
const BASE_FILL = 0.85;
const MIN_CAPACITY = 2000;
const MAX_CAPACITY = 81000;
const EXPANSION_WEEKS = 26;

// League home games plus a few cup / European ones.
function homeGames(game, club) {
  const league = game.leagues[club.leagueId];
  return Math.max(8, Math.round((league?.clubIds.length || 20) - 1)) + 4;
}

// Capacity and base price chosen so that a normal season at normal prices
// brings ~25% of the club's revenue through the gates.
export function ground(game, club) {
  if (club.ground) return club.ground;
  const target = club.finance.revenue * GATE_SHARE / homeGames(game, club);
  let price = 8 + 45 * Math.sqrt(club.finance.revenue / 250e6);
  let capacity = target / (price * BASE_FILL);
  capacity = Math.min(MAX_CAPACITY, Math.max(MIN_CAPACITY, capacity));
  price = target / (capacity * BASE_FILL);
  club.ground = { capacity: Math.round(capacity / 100) * 100, basePrice: Math.max(5, Math.round(price)), priceLevel: 2, build: null, last: null };
  return club.ground;
}

export function ticketPrice(ground) {
  return Math.round(ground.basePrice * PRICE_LEVELS[ground.priceLevel].factor);
}

// Share of seats sold: price elasticity, recent form and big games.
export function expectedFill(game, club, opponent = null) {
  const g = ground(game, club);
  const form = (club.recent || []).reduce((sum, r) => sum + (r === 'W' ? 1 : r === 'L' ? -1 : 0), 0);
  const mood = 1 + form * 0.025 + (opponent && opponent.level >= club.level ? 0.06 : 0);
  return Math.min(1, Math.max(0.2, BASE_FILL * PRICE_LEVELS[g.priceLevel].factor ** -0.8 * mood));
}

// A full stadium lifts the team a little; an empty one does not.
export function crowdBoost(fill) {
  return (fill - BASE_FILL) * 0.1;
}

// Gate income of a home match of the user's club; recorded on the ground.
export function homeGate(game, fixture) {
  const club = game.clubs[fixture.home];
  if (club.id !== game.userClubId || fixture.neutral || !club.finance) return null;
  const g = ground(game, club);
  const fill = expectedFill(game, club, game.clubs[fixture.away]);
  const attendance = Math.round(g.capacity * fill);
  const income = attendance * ticketPrice(g);
  club.finance.balance += income;
  club.finance.season.gate = (club.finance.season.gate || 0) + income;
  g.last = { attendance, fill: Math.round(fill * 100), income, date: fixture.date };
  return g.last;
}

export function expansionOptions(game, club) {
  const g = ground(game, club);
  const costPerSeat = g.basePrice * 45;
  return [0.1, 0.25].map((share) => {
    const seats = Math.max(500, Math.round((g.capacity * share) / 100) * 100);
    return { seats, cost: niceAmount(seats * costPerSeat) };
  }).filter((option) => g.capacity + option.seats <= MAX_CAPACITY);
}

export function startExpansion(game, club, option) {
  const g = ground(game, club);
  if (g.build || club.finance.balance < option.cost) return false;
  club.finance.balance -= option.cost;
  club.finance.season.building = (club.finance.season.building || 0) + option.cost;
  g.build = { seats: option.seats, done: addDays(game.date, EXPANSION_WEEKS * 7) };
  return true;
}

// Weekly: finished construction opens the new stands.
export function stadiumWeek(game, club) {
  const g = club.ground;
  if (!g?.build || game.date < g.build.done) return null;
  g.capacity += g.build.seats;
  const seats = g.build.seats;
  g.build = null;
  return seats;
}
