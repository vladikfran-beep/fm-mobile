// Season records: league awards, league history (champion, runner-up,
// awards), club honours and every player's career rows. Written once per
// season, just before the off-season changes the world.
import { standings, topScorers } from './season.js';
import { worldAwards, AWARD_NAMES } from './worldAwards.js';
import { addMessage } from '../inbox.js';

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
  recordWorldAwards(game);
  for (const player of Object.values(game.players)) {
    const s = player.stats;
    if (!s || !s.apps) continue;
    const row = [year, player.clubId, s.apps, s.goals, s.assists, Math.round(average(s) * 100)];
    player.history = [...(player.history || []), row].slice(-KEEP_CAREER);
  }
}

const PLAYER_AWARDS = ['kopa', 'yashin', 'muller', 'shoe', 'goldenBoy', 'bestPlayer', 'bestGk', 'ukraine'];

// World awards go to the records, to the winners' cabinets and the inbox.
function recordWorldAwards(game) {
  const awards = worldAwards(game);
  if (!awards) return;
  const year = awards.year;
  game.records.world = [...(game.records.world || []), awards].slice(-KEEP_SEASONS);
  const give = (id, name) => {
    const player = game.players[id];
    if (!player) return;
    player.awards = [...(player.awards || []), [year, name]];
    if (player.clubId === game.userClubId) addMessage(game, { type: 'season', title: name, text: `${player.name} отримує нагороду «${name}»!` });
  };
  awards.ballon.slice(0, 3).forEach((entry, i) => give(entry.id, i === 0 ? AWARD_NAMES.ballon : `${AWARD_NAMES.ballon} (${i + 1}-е місце)`));
  for (const key of PLAYER_AWARDS) if (awards[key]) give(awards[key].id, AWARD_NAMES[key]);
  addHonour(game, awards.club, year, AWARD_NAMES.club);
  for (const key of ['cruyff', 'bestCoach']) {
    if (!awards[key]?.user) continue;
    game.manager.trophies = [...(game.manager.trophies || []), { year, name: AWARD_NAMES[key], clubId: awards[key].clubId }];
    addMessage(game, { type: 'season', title: AWARD_NAMES[key], text: `${game.manager.name} — найкращий тренер року!` });
  }
}
