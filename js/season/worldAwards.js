// World individual awards at the end of every season, in the spirit of the
// real ones: Ballon d'Or (with a top-30 ranking), Kopa Trophy (21 or
// younger), Yashin Trophy (goalkeepers), Gerd Müller Trophy (most goals),
// Johan Cruyff Trophy (coach), Club of the Year, European Golden Shoe
// (league goals × 2 / 1.5 / 1 by league strength), Golden Boy, The Best
// FIFA (player, goalkeeper, coach) and Ukraine's footballer of the year.
// Voting = season performance + team trophies + reputation + a little luck.
import { createRng } from '../rng.js';
import { overall } from '../players.js';
import { standings } from './season.js';
import { associationRanking } from '../cups/europe.js';

export const AWARD_NAMES = {
  ballon: 'Золотий м\'яч', kopa: 'Трофей Копа', yashin: 'Трофей Яшина', muller: 'Трофей Герда Мюллера',
  cruyff: 'Трофей Йогана Кройфа', club: 'Клуб року', shoe: 'Золота бутса', goldenBoy: 'Golden Boy',
  bestPlayer: 'The Best FIFA: гравець', bestGk: 'The Best FIFA: воротар', bestCoach: 'The Best FIFA: тренер',
  ukraine: 'Футболіст року в Україні',
};

const EURO_WEIGHT = { ucl: 1, uel: 0.45, uecl: 0.25 };
const STAGE_POINTS = { 'Плей-оф': 0.5, '1/8 фіналу': 1.5, 'Чвертьфінал': 3, 'Півфінал': 5, 'Фінал': 7 };

function strengthOf(game) {
  const ranking = associationRanking(game);
  return (country) => {
    const index = ranking.indexOf(country);
    return index < 0 ? 0.6 : index < 5 ? 1 : index < 10 ? 0.82 : index < 20 ? 0.7 : 0.6;
  };
}

// Trophies and deep European runs of every club this season.
function teamPoints(game, strength) {
  const points = new Map();
  const add = (clubId, value) => clubId && points.set(clubId, (points.get(clubId) || 0) + value);
  for (const league of Object.values(game.leagues)) {
    const table = standings(game, league.id);
    const factor = strength(league.country) * (league.tier === 1 ? 1 : 0.35);
    table.forEach((row, i) => add(row.clubId, factor * 2 * (1 - i / Math.max(1, table.length - 1))));
    add(table[0]?.clubId, 6 * factor);
  }
  for (const comp of Object.values(game.competitions || {})) {
    if (comp.kind === 'europe') {
      const weight = EURO_WEIGHT[comp.id];
      for (const round of comp.rounds) for (const tie of round.ties) {
        add(tie.a, (STAGE_POINTS[round.name] || 0) * weight);
        add(tie.b, (STAGE_POINTS[round.name] || 0) * weight);
      }
      add(comp.winner, 10 * weight);
    } else if (comp.kind === 'cup' && comp.winner) {
      const factor = strength(comp.country);
      add(comp.winner, (comp.id.startsWith('cup_') ? 2.5 : comp.id.startsWith('lcup_') ? 1 : 0.5) * factor);
    }
  }
  return points;
}

const average = (s) => s.ratingSum / s.apps;
// Team success counts, but a player's own season decides more.
const TEAM_SHARE = 0.3;

// Lower divisions weigh much less; European-only clubs are top flights.
function tierFactor(game, club) {
  if (!club.leagueId) return 1;
  const tier = game.leagues[club.leagueId].tier;
  return tier === 1 ? 1 : tier === 2 ? 0.55 : 0.35;
}

function brief(game, player, score) {
  return { id: player.id, name: player.name, nat: player.nat, clubId: player.clubId, score: Math.round(score * 10) / 10,
    goals: player.stats.goals, rating: Math.round(average(player.stats) * 100) / 100 };
}

function topBy(list, score, count = 1) {
  return list.map((item) => [item, score(item)]).sort((a, b) => b[1] - a[1]).slice(0, count);
}

function playerScores(game, rng, strength, team) {
  const year = game.season.startYear;
  const candidates = Object.values(game.players).filter((p) => p.clubId && p.stats?.apps >= 15 && p.stats.mins >= 1200);
  const level = (p) => strength(game.clubs[p.clubId].country) * tierFactor(game, game.clubs[p.clubId]);
  const base = (p, perfWeight, teamWeight) => {
    const s = p.stats;
    const perf = (average(s) - 6.2) * 12 * perfWeight;
    const output = s.goals * 0.55 + s.assists * 0.35 + (['GK', 'CB', 'RB', 'LB'].includes(p.pos) ? s.cleanSheets * 0.25 : 0);
    const reputation = (overall(p) - 74) * 0.35;
    const minutes = Math.min(1, s.mins / 3200);
    return (perf + output + reputation) * minutes * level(p) + (team.get(p.clubId) || 0) * teamWeight * TEAM_SHARE;
  };
  const noisy = (value, amount) => value + rng.spread(amount);
  const keeper = (p) => (average(p.stats) - 6.2) * 12 + p.stats.cleanSheets * 0.6 + (overall(p) - 74) * 0.35;
  return { candidates, year, base, noisy, keeper, level };
}

function coachScores(game, rng, strength, team) {
  const clubs = Object.values(game.clubs).filter((c) => c.leagueId);
  const score = new Map();
  for (const league of Object.values(game.leagues)) {
    const order = [...league.clubIds].sort((a, b) => game.clubs[b].level - game.clubs[a].level);
    standings(game, league.id).forEach((row, i) => {
      const expected = order.indexOf(row.clubId);
      score.set(row.clubId, (team.get(row.clubId) || 0) + (expected - i) * 0.5 * strength(league.country) * (league.tier === 1 ? 1 : 0.4));
    });
  }
  return (amount) => {
    const [club] = topBy(clubs, (c) => (score.get(c.id) || 0) + rng.spread(amount))[0];
    const user = club.id === game.userClubId;
    return { name: user ? game.manager.name : club.coach?.name || '—', clubId: club.id, user };
  };
}

function computeWorldAwards(game) {
  const rng = createRng(`${game.careerId}-world-awards-${game.season.startYear}`);
  const strength = strengthOf(game);
  const team = teamPoints(game, strength);
  const { candidates, year, base, noisy, keeper, level } = playerScores(game, rng, strength, team);
  const age = (p) => year + 1 - p.born;
  const ballon = topBy(candidates, (p) => noisy(base(p, 1, 1), 1.5), 30).map(([p, s]) => brief(game, p, s));
  const pick = (list, score) => { const [top] = topBy(list, score); return top ? brief(game, top[0], top[1]) : null; };
  const young = candidates.filter((p) => age(p) <= 21);
  const keepers = candidates.filter((p) => p.pos === 'GK');
  const topFlight = (p) => game.clubs[p.clubId].leagueId && game.leagues[game.clubs[p.clubId].leagueId].tier === 1;
  const ranking = associationRanking(game);
  const shoeFactor = (p) => { const i = ranking.indexOf(game.clubs[p.clubId].country); return i < 5 ? 2 : i < 22 ? 1.5 : 1; };
  const scorers = Object.values(game.players).filter((p) => p.clubId && p.stats?.goals > 0 && topFlight(p));
  const coach = coachScores(game, rng, strength, team);
  const [clubOfYear] = topBy(Object.values(game.clubs), (c) => (team.get(c.id) || 0) + rng.spread(0.5))[0];
  const shoe = pick(scorers, (p) => (p.stats.lgGoals || 0) * shoeFactor(p));
  if (shoe) {
    shoe.lgGoals = game.players[shoe.id].stats.lgGoals || 0;
    shoe.points = Math.round(shoe.lgGoals * shoeFactor(game.players[shoe.id]) * 10) / 10;
  }
  return {
    year,
    ballon,
    kopa: pick(young, (p) => noisy(base(p, 1, 1), 1)),
    yashin: pick(keepers, (p) => noisy(keeper(p) * level(p) + (team.get(p.clubId) || 0) * TEAM_SHARE, 1)),
    muller: pick(scorers, (p) => p.stats.goals - p.stats.mins / 100000),
    cruyff: coach(1),
    club: clubOfYear.id,
    shoe,
    goldenBoy: pick(young, (p) => noisy(base(p, 1, 0.6) + (p.pot - overall(p)) * 0.25, 1.5)),
    bestPlayer: pick(candidates, (p) => noisy(base(p, 1.25, 0.6), 2)),
    bestGk: pick(keepers, (p) => noisy(keeper(p) * level(p) + (team.get(p.clubId) || 0) * TEAM_SHARE * 0.7, 1.5)),
    bestCoach: coach(2),
    ukraine: pick(candidates.filter((p) => p.nat === 'UKR'), (p) => noisy(base(p, 1, 1), 1)),
  };
}

// Computed once when the season is over; cached until the next season.
export function worldAwards(game) {
  if (!game.season.finished) return null;
  if (game.worldAwards?.year !== game.season.startYear) game.worldAwards = computeWorldAwards(game);
  return game.worldAwards;
}
