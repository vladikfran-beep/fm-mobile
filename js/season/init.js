// Dynamic career state on top of the static world: player condition/form,
// club tactics and the first season's fixtures.
import { LEAGUE_BY_ID } from '../../data/index.js';
import { createRng } from '../rng.js';
import { emptySeason, createLeagueFixtures } from './season.js';
import { generateStaff } from '../staff.js';

const AI_FORMATIONS = [['4-3-3', 4], ['4-2-3-1', 4], ['4-4-2', 3], ['4-1-4-1', 2], ['3-5-2', 2], ['5-3-2', 1]];

export function emptyStats() {
  return { apps: 0, mins: 0, goals: 0, assists: 0, ratingSum: 0, yellow: 0, red: 0, cleanSheets: 0, motm: 0 };
}

export function initPlayer(player) {
  player.form = 0;
  player.condition = 100;
  player.morale = 60;
  player.injury = null;
  player.susp = 0;
  player.yc = 0;
  player.last5 = [];
  player.stats = emptyStats();
}

export function defaultTactics(rng) {
  return { formation: rng.weighted(AI_FORMATIONS), mentality: 3, pressing: 3, tempo: 3, width: 3 };
}

export function initCareerState(game) {
  const rng = createRng(`${game.careerId}-init`);
  for (const player of Object.values(game.players)) initPlayer(player);
  for (const club of Object.values(game.clubs)) {
    club.tactics = club.id === game.userClubId
      ? { formation: '4-3-3', mentality: 3, pressing: 3, tempo: 3, width: 3 }
      : defaultTactics(rng);
    club.familiarity = 70;
    club.recent = [];
    club.played = 0;
    club.lineup = null;
    club.training = { focus: 'balanced', intensity: 2 };
  }
  generateStaff(game);
  for (const league of Object.values(game.leagues)) {
    league.cycles = LEAGUE_BY_ID[league.id]?.cycles || 2;
  }
  game.season = emptySeason(game.season.startYear);
  game.lastMatch = null;
  game.lastDay = null;
  createLeagueFixtures(game);
  game.nextWeekly = null;
}
