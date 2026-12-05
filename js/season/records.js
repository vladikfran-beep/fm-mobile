// Season records: league awards, league history (champion, runner-up,
// awards), club honours and every player's career rows. Written once per
// season, just before the off-season changes the world.
import { standings, topScorers } from './season.js';

const KEEP_SEASONS = 30;
const KEEP_CAREER = 20;

const average = (stats) => (stats.apps ? stats.ratingSum / stats.apps : 0);

function brief(player) {
  if (!player) return null;
  const s = player.stats;
  return { id: player.id, name: player.name, clubId: player.clubId, goals: s.lgGoals || 0, rating: Math.round(average(s) * 100) / 100 };
}

function best(list, score) {
  return list.reduce((top, player) => (!top || score(player) > score(top) ? player : top), null);
}

// Player of the season, young player (21 or younger) and top scorer.
export function leagueAwards(game, leagueId) {
  const league = game.leagues[leagueId];
  const ids = new Set(league.clubIds);
  const rounds = (league.clubIds.length - 1) * (league.cycles || 2);
  const regular = Object.values(game.players)
    .filter((p) => ids.has(p.clubId) && (p.stats.lgApps || 0) >= Math.round(rounds * 0.5));
  const score = (p) => average(p.stats) + (p.stats.lgGoals || 0) * 0.012 + (p.stats.lgAssists || 0) * 0.008;
  const age = game.season.startYear + 1;
  return {
    mvp: brief(best(regular, score)),
    young: brief(best(regular.filter((p) => age - p.born <= 21), score)),
    scorer: brief(topScorers(game, leagueId, 1)[0]),
  };
}

function addHonour(game, clubId, year, name) {
  if (!clubId) return;
  const list = game.records.honours[clubId] || (game.records.honours[clubId] = []);
  list.push([year, name]);
}

export function recordSeason(game) {
  const year = game.season.startYear;
  game.records = game.records || { leagues: {}, honours: {} };
  for (const league of Object.values(game.leagues)) {
    const table = standings(game, league.id);
    const entry = {
      year, champion: table[0]?.clubId, runnerUp: table[1]?.clubId, points: table[0]?.pts,
      awards: leagueAwards(game, league.id),
    };
    const history = game.records.leagues[league.id] || [];
    game.records.leagues[league.id] = [...history, entry].slice(-KEEP_SEASONS);
    addHonour(game, entry.champion, year, league.name);
  }
  for (const comp of Object.values(game.competitions || {})) {
    if (comp.winner && comp.kind !== 'playoff') addHonour(game, comp.winner, year, comp.name);
  }
  for (const player of Object.values(game.players)) {
    const s = player.stats;
    if (!s || !s.apps) continue;
    const row = [year, player.clubId, s.apps, s.goals, s.assists, Math.round(average(s) * 100)];
    player.history = [...(player.history || []), row].slice(-KEEP_CAREER);
  }
}
