// Dynamic career state on top of the static world: player condition/form,
// club tactics and the first season's fixtures.
import { LEAGUE_BY_ID } from '../../data/index.js';
import { createRng } from '../rng.js';
import { emptySeason, createLeagueFixtures } from './season.js';
import { generateStaff, assignClubStaff } from '../staff.js';
import { initFinances, initClubFinance } from '../economy.js';
import { generateFreeAgents } from '../world/generate.js';
import { COUNTRY_BY_ID } from '../../data/index.js';
import { setupSeasonCompetitions } from '../cups/index.js';
import { squadAverage, overall } from '../players.js';
import { measureWorld } from './balance.js';

const AI_FORMATIONS = [['4-3-3', 4], ['4-2-3-1', 4], ['4-4-2', 3], ['4-1-4-1', 2], ['3-5-2', 2], ['5-3-2', 1]];

export function emptyStats() {
  return { apps: 0, mins: 0, goals: 0, assists: 0, ratingSum: 0, yellow: 0, red: 0, cleanSheets: 0, motm: 0, lgApps: 0, lgGoals: 0, lgAssists: 0 };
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
  player.seasonOvr = overall(player);
}

export function defaultTactics(rng) {
  return { formation: rng.weighted(AI_FORMATIONS), mentality: 3, pressing: 3, tempo: 3, width: 3 };
}

const FREE_AGENTS = 80;

export function addFreeAgents(game, rng, count = FREE_AGENTS) {
  game.freeAgents = game.freeAgents || [];
  const countries = Object.values(COUNTRY_BY_ID);
  for (let i = 0; i < count; i += 1) {
    const country = rng.pick(countries);
    const ctx = { country, foreign: Object.entries(country.foreign), tier: 1, level: 60, startYear: game.season.startYear };
    const [player] = generateFreeAgents(rng, ctx, 1);
    const id = `p${game.nextPlayerId}`;
    game.nextPlayerId += 1;
    game.players[id] = { id, ...player, clubId: null, contract: null, clause: null };
    initPlayer(game.players[id]);
    game.freeAgents.push(id);
  }
}

function initClubState(game, rng, club) {
  club.tactics = club.id === game.userClubId
    ? { formation: '4-3-3', mentality: 3, pressing: 3, tempo: 3, width: 3 }
    : defaultTactics(rng);
  club.familiarity = 70;
  club.recent = [];
  club.played = 0;
  club.lineup = null;
  club.training = { focus: 'balanced', intensity: 2 };
  if (club.id === game.userClubId) club.autoPick = true;
}

// A club added to a running career (save migrations): full state at once.
export function initAddedClub(game, rng, club) {
  for (const id of club.playerIds) initPlayer(game.players[id]);
  initClubState(game, rng, club);
  assignClubStaff(game, rng, club);
  initClubFinance(game, club, rng, game.season.startYear);
}

export function initCareerState(game) {
  const rng = createRng(`${game.careerId}-init`);
  for (const player of Object.values(game.players)) initPlayer(player);
  for (const club of Object.values(game.clubs)) initClubState(game, rng, club);
  generateStaff(game);
  initFinances(game);
  addFreeAgents(game, rng);
  for (const league of Object.values(game.leagues)) {
    league.cycles = LEAGUE_BY_ID[league.id]?.cycles || 2;
  }
  game.season = emptySeason(game.season.startYear);
  game.lastMatch = null;
  game.lastDay = null;
  for (const club of Object.values(game.clubs)) club.squadAvg = squadAverage(game, club);
  measureWorld(game);
  createLeagueFixtures(game);
  setupSeasonCompetitions(game);
  game.nextWeekly = null;
}
