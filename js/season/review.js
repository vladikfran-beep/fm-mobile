// Season review for the user: final position against the board's
// expectation, trophies, promotion/relegation, the board's verdict, the
// manager's reputation change and job offers. Computed once per season.
import { createRng } from '../rng.js';
import { standings } from './season.js';
import { DOMESTIC_RULES } from './zones.js';
import { PLAYOFFS, upperLeague } from './playoffs.js';
import { maxClubLevel } from '../manager.js';
import { leagueAwards } from './records.js';
import { europeanRun, europeanReputation } from './prestige.js';

// Clubs changing division: { up: Map(clubId → leagueId), down: Map(...) }.
export function leagueMoves(game) {
  const up = new Map();
  const down = new Map();
  for (const league of Object.values(game.leagues)) {
    const upper = upperLeague(game, league);
    if (!upper) continue;
    const lower = standings(game, league.id).map((row) => row.clubId);
    const top = standings(game, upper.id).map((row) => row.clubId);
    const promo = DOMESTIC_RULES[league.id]?.promo;
    const rel = DOMESTIC_RULES[upper.id]?.rel;
    const promoted = promo ? lower.slice(promo[0] - 1, promo[1]) : [];
    const relegated = rel ? top.slice(rel[0] - 1, rel[1]) : [];
    const playoff = game.competitions?.[`po_${league.id}`];
    if (playoff?.winner) {
      promoted.push(...playoff.promoted);
      relegated.push(...playoff.relegated);
    } else if (PLAYOFFS[league.id] && !PLAYOFFS[league.id].upper) {
      promoted.push(lower[PLAYOFFS[league.id].seeds[0] - 1]);
    }
    promoted.forEach((id) => up.set(id, upper.id));
    relegated.forEach((id) => down.set(id, league.id));
  }
  return { up, down };
}

// Where the board expected the club to finish: its strength rank in the league.
// League prize money (paid at the start of the next season): up to 8 % of
// the club's revenue for the champion.
export function meritShare(game, league, position) {
  return 0.08 * (1 - (position - 1) / Math.max(1, league.clubIds.length - 1));
}

export function expectedPosition(game, league, clubId) {
  const order = [...league.clubIds].sort((a, b) => game.clubs[b].level - game.clubs[a].level);
  return order.indexOf(clubId) + 1;
}

function verdictFor(score) {
  if (score >= 4) return 'Рада в захваті від сезону.';
  if (score >= 0) return 'Рада задоволена результатом.';
  if (score >= -5) return 'Рада розчарована, але дає ще один шанс.';
  return 'Рада директорів вирішила звільнити тебе.';
}

export function seasonReview(game) {
  const year = game.season.startYear;
  if (game.review?.year === year) return game.review;
  const club = game.clubs[game.userClubId];
  const league = game.leagues[club.leagueId];
  const table = standings(game, league.id);
  const position = table.findIndex((row) => row.clubId === club.id) + 1;
  const expected = expectedPosition(game, league, club.id);
  const moves = leagueMoves(game);
  const trophies = Object.values(game.competitions || {})
    .filter((comp) => comp.winner === club.id && comp.kind !== 'playoff').map((comp) => comp.name);
  if (position === 1) trophies.unshift(league.name);
  const promoted = moves.up.has(club.id);
  const relegated = moves.down.has(club.id);
  const broke = club.finance.balance < -0.25 * club.finance.revenue;
  // Going down hurts much more when the squad was good enough to stay up.
  const safeLine = DOMESTIC_RULES[league.id]?.relplayoff?.[0] || DOMESTIC_RULES[league.id]?.rel?.[0] || league.clubIds.length + 1;
  const relegationCost = relegated ? (expected < safeLine ? 6 : 1) : 0;
  const euro = europeanRun(game, club.id);
  const score = Math.round((expected - position) * (20 / league.clubIds.length)) + trophies.length * 3
    + (promoted ? 4 : 0) + (euro ? 1 + euro.roundsWon : 0) - relegationCost - (broke ? 3 : 0) - ((game.boardWarnings || 0) >= 2 ? 2 : 0);
  // A manager who arrived mid-season is not sacked for the first half.
  const joinedMid = (game.history || []).some((row) => row.year === year && row.left);
  const sacked = score < -5 && !joinedMid;
  const euroRep = europeanReputation(euro);
  const repDelta = Math.max(-12, Math.min(20, Math.round(score * 1.5) + (position === 1 && league.tier === 1 ? 5 : 0) + euroRep));
  const merit = Math.round(meritShare(game, league, position) * club.finance.revenue);
  const reputation = Math.max(0, Math.min(100, game.manager.reputation + repDelta));
  game.review = {
    year, clubId: club.id, leagueId: league.id, position, points: table[position - 1].pts, expected,
    trophies, promoted, relegated, score, sacked, verdict: verdictFor(score), repDelta, euro, euroRep, merit,
    prizes: club.finance.season.prizes || 0, euroPrizes: club.finance.season.euro || 0,
    awards: leagueAwards(game, league.id),
    offers: jobOffers(game, createRng(`${game.careerId}-offers-${year}`), club, reputation, score, sacked),
    newClubId: null,
  };
  return game.review;
}

function jobOffers(game, rng, club, reputation, score, sacked) {
  if (!sacked && score < 2) return [];
  const limit = maxClubLevel(reputation);
  const clubs = Object.values(game.clubs).filter((c) => !c.background && c.id !== club.id && c.level <= limit);
  // Clubs a step up (or down after a sacking), home country first.
  const near = (c) => (c.country === club.country ? 0 : 1);
  const pool = sacked
    ? clubs.filter((c) => c.level <= club.level - 2 && c.level >= club.level - 12)
      .sort((a, b) => near(a) - near(b) || b.level - a.level).slice(0, 10)
    : clubs.filter((c) => c.level >= club.level + 2 && c.level <= club.level + 10)
      .sort((a, b) => near(a) - near(b) || a.level - b.level).slice(0, 10);
  const picked = [];
  while (pool.length && picked.length < 3) picked.push(pool.splice(rng.int(0, pool.length - 1), 1)[0].id);
  if (sacked && picked.length < 2) {
    const fallback = clubs.sort((a, b) => a.level - b.level).slice(0, 2).map((c) => c.id);
    for (const id of fallback) if (!picked.includes(id)) picked.push(id);
  }
  return picked;
}
