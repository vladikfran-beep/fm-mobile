// Money: player values, wages, club revenue and weekly finances.
// Amounts are euros; wages are per week.
import { overall } from './players.js';
import { createRng } from './rng.js';

// Median club revenue (€M per season) and the level of that median club.
const REVENUE = {
  eng1: [250, 76], eng2: [35, 67], eng3: [9, 59], eng4: [4.5, 52],
  esp1: [120, 75], esp2: [15, 64], ita1: [110, 74], ita2: [12, 63],
  ger1: [150, 75], ger2: [30, 66], fra1: [90, 73], fra2: [12, 62],
  por1: [30, 68], ned1: [35, 69], bel1: [30, 70], tur1: [40, 69], sco1: [18, 66],
  ukr1: [6, 64], ukr2: [1, 55],
};
const WAGE_SHARE = 0.6;
export const WAGE_BUDGET_SHARE = 0.68;

const M = 1e6;

export function formatMoney(amount) {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : '';
  if (abs >= M) return `${sign}€${(abs / M).toFixed(abs >= 10 * M ? 0 : 1).replace('.', ',')} млн`;
  if (abs >= 1000) return `${sign}€${Math.round(abs / 1000)} тис.`;
  return `${sign}€${Math.round(abs)}`;
}

// Rounds to a "nice" price: 2 significant digits.
export function niceAmount(amount) {
  if (amount <= 0) return 0;
  const magnitude = 10 ** Math.max(0, Math.floor(Math.log10(amount)) - 1);
  return Math.round(amount / magnitude) * magnitude;
}

export function clubRevenue(club) {
  const [median, level] = REVENUE[club.leagueId] || (club.background ? [9, 62] : [5, 60]);
  return median * M * Math.exp((club.level - level) * 0.09);
}

// Market value: rating, age, potential and contract length.
export function playerValue(player, seasonYear) {
  const ovr = overall(player);
  const age = seasonYear - player.born;
  let value = 0.1 * M * Math.exp((ovr - 50) * 0.172);
  value *= age <= 21 ? 1.3 : age <= 25 ? 1.15 : age <= 28 ? 1 : age <= 30 ? 0.8 : age <= 32 ? 0.55 : 0.3;
  if (age <= 23) value *= 1 + Math.max(0, player.pot - ovr) * 0.04;
  const yearsLeft = player.contract ? player.contract.until - seasonYear - 1 : 2;
  if (yearsLeft <= 0) value *= 0.6;
  else if (yearsLeft === 1) value *= 0.85;
  return niceAmount(Math.max(10000, value));
}

// Wage a player of this rating would earn at an average club of the league.
export function baseWage(player, wageScale = 1) {
  return niceAmount(1000 * Math.exp((overall(player) - 50) * 0.14) * wageScale);
}

export function wageBill(game, club) {
  const players = club.playerIds.reduce((sum, id) => sum + (game.players[id].contract?.wage || 0), 0);
  const staff = Object.values(club.staff || {}).reduce((sum, id) => sum + (game.staff[id]?.wage || 0), 0);
  return players + staff;
}

export function staffWage(stars, wageScale) {
  return niceAmount(300 * stars ** 1.5 * wageScale);
}

// Contracts, wages and budgets for a fresh world: each club starts balanced.
export function initFinances(game) {
  const rng = createRng(`${game.careerId}-finance`);
  const year = game.season.startYear;
  const scales = {};
  for (const club of Object.values(game.clubs)) {
    if (!club.playerIds) continue;
    (scales[club.leagueId] = scales[club.leagueId] || []).push(initClubFinance(game, club, rng, year));
  }
  for (const league of Object.values(game.leagues)) {
    const list = (scales[league.id] || [1]).sort((a, b) => a - b);
    league.wageScale = list[Math.floor(list.length / 2)];
  }
  for (const id of game.staffPool || []) game.staff[id].wage = staffWage(game.staff[id].stars, 0.5);
}

// Wages scaled so the wage bill fits the club's revenue; returns the scale.
export function initClubFinance(game, club, rng, year) {
  const revenue = clubRevenue(club);
  const players = club.playerIds.map((id) => game.players[id]);
  const base = players.reduce((sum, player) => sum + baseWage(player), 0) || 1;
  const scale = (revenue * WAGE_SHARE * 0.9) / 52 / base;
  club.wageScale = scale;
  for (const player of players) {
    player.contract = { wage: baseWage(player, scale), until: year + rng.int(1, player.youth ? 3 : 5) };
    setClause(player, club, rng, year);
  }
  for (const id of Object.values(club.staff || {})) game.staff[id].wage = staffWage(game.staff[id].stars, scale);
  club.finance = {
    balance: niceAmount(revenue * 0.25),
    transferBudget: niceAmount(revenue * 0.2),
    wageBudget: niceAmount((revenue * WAGE_BUDGET_SHARE) / 52),
    revenue,
    season: { income: 0, wages: 0, transfersIn: 0, transfersOut: 0, prizes: 0 },
  };
  return scale;
}

// Spanish clubs must set a release clause; elsewhere it is occasional.
export function setClause(player, club, rng, year) {
  const value = playerValue(player, year);
  if (club.country === 'ESP') player.clause = niceAmount(value * (2.5 + rng.next() * 1.5));
  else if (rng.chance(0.1)) player.clause = niceAmount(value * (1.8 + rng.next() * 1.2));
  else player.clause = null;
}

// AI clubs: flat revenue. The user's club is handled in facilities.js.
export function weeklyFinances(game) {
  for (const club of Object.values(game.clubs)) {
    if (!club.finance || club.id === game.userClubId) continue;
    const income = club.finance.revenue / 52;
    const wages = wageBill(game, club);
    club.finance.balance += income - wages;
    club.finance.season.income += income;
    club.finance.season.wages += wages;
    club.finance.lastWeek = { income, wages };
  }
}

// Summer window: start of season to 1 Sep; winter: January.
export function transferWindowOpen(date) {
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return (month >= 6 && month <= 8) || (month === 9 && day <= 1) || month === 1 || (month === 2 && day <= 2);
}
