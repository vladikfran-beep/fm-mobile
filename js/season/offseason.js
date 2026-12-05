// Between seasons: history and honours, promotion and relegation, UEFA
// coefficients, squads (retirements, contracts, academy), club strength and
// finances, the manager's new job if any, then the new season's fixtures.
import { createRng } from '../rng.js';
import { squadAverage } from '../players.js';
import { standings, emptySeason, createLeagueFixtures } from './season.js';
import { seasonReview, leagueMoves } from './review.js';
import { closeCoefficients, backgroundStandings } from '../cups/europe.js';
import { setupSeasonCompetitions } from '../cups/index.js';
import { clubRevenue, niceAmount, formatMoney, WAGE_BUDGET_SHARE } from '../economy.js';
import { sponsorBonus, activeSponsor } from '../facilities.js';
import { measureWorld } from './balance.js';
import { updatePrestige, europeEntryPrestige } from './prestige.js';
import { meritShare } from './review.js';
import { addFreeAgents } from './init.js';
import { addMessage } from '../inbox.js';
import { recordSeason } from './records.js';
import { formatSeason } from '../format.js';
import {
  reassessPotential, retirePlayers, returnLoans, expireContracts, academyIntake, refillSquads, trimSquads, resetPlayers,
} from './squads.js';

function topDivisionOrder(game) {
  const order = {};
  for (const league of Object.values(game.leagues)) {
    if (league.tier === 1) order[league.country] = standings(game, league.id).map((row) => row.clubId);
  }
  return order;
}

function buildLastSeason(game, rng) {
  const order = topDivisionOrder(game);
  const comps = game.competitions || {};
  const last = { champions: {}, runnersUp: {}, cupWinners: {}, cupRunnersUp: {}, europe: {}, standings: { ...backgroundStandings(game, rng), ...order } };
  for (const [code, clubs] of Object.entries(order)) {
    last.champions[code] = clubs[0];
    last.runnersUp[code] = clubs[1];
    const cup = comps[`cup_${code}`];
    if (cup?.winner) { last.cupWinners[code] = cup.winner; last.cupRunnersUp[code] = cup.runnerUp; }
  }
  for (const id of ['ucl', 'uel', 'uecl']) if (comps[id]?.winner) last.europe[id] = comps[id].winner;
  return last;
}

function applyMoves(game, { up, down }) {
  for (const [clubId, leagueId] of [...up, ...down]) {
    const club = game.clubs[clubId];
    const from = game.leagues[club.leagueId];
    from.clubIds = from.clubIds.filter((id) => id !== clubId);
    game.leagues[leagueId].clubIds.push(clubId);
    club.leagueId = leagueId;
  }
}

// Merit money for the final position, new strength, revenue and budgets.
function updateClubs(game, merit, relegated, prestige) {
  for (const club of Object.values(game.clubs)) {
    const now = squadAverage(game, club);
    club.prevLevel = club.level;
    club.level = Math.max(40, Math.min(92, Math.round(club.level + now - (club.squadAvg ?? now) + (prestige.get(club.id) || 0))));
    club.squadAvg = now;
    club.lineup = null;
    club.recent = [];
    club.played = 0;
    const finance = club.finance;
    if (!finance) continue;
    finance.balance += (merit.get(club.id) || 0) * finance.revenue;
    const revenue = clubRevenue(club);
    const oldRevenue = finance.revenue;
    finance.revenue = relegated.has(club.id) ? Math.max(revenue, finance.revenue * 0.6) : revenue;
    // Ticket prices follow the club's standing (more after promotion, less after relegation).
    if (club.ground) club.ground.basePrice = Math.max(5, Math.round(club.ground.basePrice * Math.min(1.25, Math.max(0.8, finance.revenue / oldRevenue))));
    finance.wageBudget = niceAmount((finance.revenue * WAGE_BUDGET_SHARE) / 52);
    finance.transferBudget = niceAmount(Math.max(0, Math.min(finance.balance * 0.5 + finance.revenue * 0.1, finance.revenue * 0.6)));
    finance.season = { income: 0, wages: 0, transfersIn: 0, transfersOut: 0, prizes: 0, euro: 0 };
  }
}

function meritShares(game) {
  const merit = new Map();
  for (const league of Object.values(game.leagues)) {
    standings(game, league.id).forEach((row, i) => merit.set(row.clubId, meritShare(game, league, i + 1)));
  }
  return merit;
}

function champions(game) {
  return new Set(Object.values(game.leagues).map((league) => standings(game, league.id)[0]?.clubId).filter(Boolean));
}

function updateManager(game, review) {
  const { manager } = game;
  manager.prevReputation = manager.reputation;
  manager.reputation = Math.max(0, Math.min(100, manager.reputation + review.repDelta));
  manager.trophies = [...(manager.trophies || []), ...review.trophies.map((name) => ({ year: review.year, name, clubId: review.clubId }))];
  game.history = [...(game.history || []), {
    year: review.year, clubId: review.clubId, leagueId: review.leagueId, position: review.position, points: review.points,
    trophies: review.trophies, promoted: review.promoted, relegated: review.relegated,
  }];
  if (review.newClubId) {
    game.clubs[game.userClubId].autoPick = false;
    game.userClubId = review.newClubId;
    game.clubs[review.newClubId].autoPick = true;
  }
}

// What the new season starts with: league prize money, the club's new
// rating and the manager's reputation.
function seasonMoneyMessage(game, review) {
  const club = game.clubs[game.userClubId];
  const parts = [];
  if (review.clubId === club.id && review.merit) parts.push(`призові за ${review.position} місце: ${formatMoney(review.merit)}`);
  const euro = club.finance?.season.euro;
  if (euro) parts.push(`єврокубки (стартові): ${formatMoney(euro)}`);
  const levelChange = club.level - (club.prevLevel ?? club.level);
  parts.push(`рейтинг клубу ${club.level}${levelChange ? ` (${levelChange > 0 ? '+' : ''}${levelChange})` : ''}`);
  parts.push(`твоя репутація ${game.manager.reputation} (${review.repDelta >= 0 ? '+' : ''}${review.repDelta})`);
  addMessage(game, { type: 'season', title: 'Підсумки міжсезоння', text: `${parts.join('; ')}. Трансферний бюджет: ${formatMoney(club.finance.transferBudget)}`, data: { route: '/finance' } });
}

export function canStartNewSeason(game) {
  const review = seasonReview(game);
  return game.season.finished && (!review.sacked || Boolean(review.newClubId));
}

export function startNewSeason(game) {
  if (!canStartNewSeason(game)) return false;
  const review = seasonReview(game);
  const next = game.season.startYear + 1;
  const rng = createRng(`${game.careerId}-offseason-${next}`);
  recordSeason(game);
  const bonus = sponsorBonus(game, game.clubs[game.userClubId], review);
  const moves = leagueMoves(game);
  const merit = meritShares(game);
  const prestige = updatePrestige(game, moves, champions(game));
  game.lastSeason = buildLastSeason(game, rng);
  closeCoefficients(game);
  applyMoves(game, moves);
  updateManager(game, review);
  seasonSquads(game, rng, next);
  updateClubs(game, merit, new Set(moves.down.keys()), prestige);
  game.season = emptySeason(next);
  createLeagueFixtures(game);
  setupSeasonCompetitions(game);
  europeEntryPrestige(game);
  resetCareerFlags(game);
  newSeasonMessage(game, moves, next);
  if (bonus) addMessage(game, { type: 'news', title: 'Бонус від спонсора', text: `Спонсор виплатив ${formatMoney(bonus)} за виконання цілей сезону.` });
  seasonMoneyMessage(game, review);
  if (!activeSponsor(game, game.clubs[game.userClubId])) {
    addMessage(game, { type: 'news', title: 'Спонсорські пропозиції', text: 'Контракт зі спонсором завершився. Обери нового в «Фінансах».', data: { route: '/finance' } });
  }
  return true;
}

function seasonSquads(game, rng, year) {
  measureWorld(game);
  for (const player of Object.values(game.players)) reassessPotential(player, rng, year);
  game.retiredLast = retirePlayers(game, rng, year).filter((p) => p.clubId === game.userClubId).map((p) => p.name);
  game.freeAgents = (game.freeAgents || []).filter((id) => game.players[id]);
  returnLoans(game);
  game.leftLast = expireContracts(game, rng, year);
  academyIntake(game, rng, year);
  trimSquads(game, year);
  if (game.freeAgents.length < 80) addFreeAgents(game, rng, 80 - game.freeAgents.length);
  refillSquads(game, rng, year);
  resetPlayers(game);
  trimStaffPool(game);
}

// Retired players keep joining the coach market: keep its best 100.
function trimStaffPool(game) {
  const pool = game.staffPool.map((id) => game.staff[id]).sort((a, b) => b.stars - a.stars);
  for (const coach of pool.slice(100)) delete game.staff[coach.id];
  game.staffPool = pool.slice(0, 100).map((coach) => coach.id);
}

function resetCareerFlags(game) {
  game.lastMatch = null;
  game.lastDay = null;
  game.nextWeekly = null;
  game.negotiations = {};
  game.boardWarnings = 0;
  game.lastBoardWarning = null;
  for (const message of game.inbox || []) if (message.type === 'offer') message.resolved = true;
}

function newSeasonMessage(game, moves, year) {
  const club = game.clubs[game.userClubId];
  const lines = [`Сезон ${formatSeason(year)} стартує. Твій клуб: ${club.name}, ${game.leagues[club.leagueId].name}.`];
  if (game.retiredLast.length) lines.push(`Завершили кар'єру: ${game.retiredLast.join(', ')}.`);
  if (game.leftLast.length) lines.push(`Пішли після завершення контракту: ${game.leftLast.join(', ')}.`);
  const country = club.country;
  const ups = [...moves.up.keys()].filter((id) => game.clubs[id].country === country).map((id) => game.clubs[id].name);
  if (ups.length) lines.push(`Підвищилися в класі: ${ups.join(', ')}.`);
  addMessage(game, { type: 'season', title: 'Новий сезон', text: lines.join(' ') });
}
