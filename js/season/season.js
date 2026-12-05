// Season: fixtures for every competition, the calendar and standings.
import { createRng } from '../rng.js';
import { roundRobin, spreadRounds, seasonWeekends, seasonMidweeks } from './schedule.js';
import { addDays } from './dates.js';

export function emptySeason(startYear) {
  return { startYear, fixtures: [], days: {}, dayList: [], byComp: {}, finished: false };
}

export function addFixture(season, fixture) {
  const id = season.fixtures.length;
  const full = { id, result: null, ...fixture };
  season.fixtures.push(full);
  if (!season.days[full.date]) {
    season.days[full.date] = [];
    season.dayList.push(full.date);
    season.dayList.sort();
  }
  season.days[full.date].push(id);
  (season.byComp[full.comp] = season.byComp[full.comp] || []).push(id);
  return full;
}

export function createLeagueFixtures(game) {
  const year = game.season.startYear;
  const rng = createRng(`${game.careerId}-fixtures-${year}`);
  const weekends = seasonWeekends(year);
  const midweeks = seasonMidweeks(year);
  for (const league of Object.values(game.leagues)) {
    const rounds = roundRobin(league.clubIds, league.cycles || 2, rng);
    const dates = spreadRounds(rounds.length, weekends, midweeks);
    rounds.forEach((pairs, index) => {
      for (const [home, away] of pairs) {
        addFixture(game.season, { comp: league.id, round: index + 1, date: dates[index], home, away });
      }
    });
  }
  game.date = addDays(game.season.dayList[0], -7);
}

export function fixturesOn(game, date) {
  return (game.season.days[date] || []).map((id) => game.season.fixtures[id]);
}

// Today if its fixtures are not all played yet (e.g. the day-by-day
// simulation stopped right before the user's match), else the next date
// that still has unplayed fixtures.
export function nextMatchDate(game) {
  if (fixturesOn(game, game.date).some((f) => !f.result)) return game.date;
  return game.season.dayList.find((date) => date > game.date && fixturesOn(game, date).some((f) => !f.result)) || null;
}

export function userFixtureOn(game, date) {
  const mine = [game.userClubId, game.userNationId];
  return fixturesOn(game, date).find((f) => !f.result && (mine.includes(f.home) || mine.includes(f.away))) || null;
}

export function clubFixtures(game, clubId) {
  return game.season.fixtures.filter((f) => f.home === clubId || f.away === clubId);
}

export function standings(game, leagueId) {
  const league = game.leagues[leagueId];
  const rows = {};
  for (const clubId of league.clubIds) {
    rows[clubId] = { clubId, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  }
  for (const id of game.season.byComp[leagueId] || []) {
    const fixture = game.season.fixtures[id];
    if (!fixture.result || !rows[fixture.home] || !rows[fixture.away]) continue;
    const [hg, ag] = fixture.result;
    addResult(rows[fixture.home], hg, ag);
    addResult(rows[fixture.away], ag, hg);
  }
  return Object.values(rows).sort((a, b) => (
    b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf
      || game.clubs[a.clubId].name.localeCompare(game.clubs[b.clubId].name, 'uk')
  ));
}

function addResult(row, scored, conceded) {
  row.p += 1;
  row.gf += scored;
  row.ga += conceded;
  if (scored > conceded) { row.w += 1; row.pts += 3; }
  else if (scored === conceded) { row.d += 1; row.pts += 1; }
  else row.l += 1;
}

export function leagueFinished(game, leagueId) {
  return (game.season.byComp[leagueId] || []).every((id) => game.season.fixtures[id].result);
}

// League goals only (cup and European goals are not counted).
export function topScorers(game, leagueId, limit = 10) {
  const clubIds = new Set(game.leagues[leagueId].clubIds);
  return Object.values(game.players)
    .filter((player) => clubIds.has(player.clubId) && player.stats.lgGoals > 0)
    .sort((a, b) => b.stats.lgGoals - a.stats.lgGoals || (b.stats.lgAssists || 0) - (a.stats.lgAssists || 0))
    .slice(0, limit);
}
