// Builds the whole playable world for a new career: every league, club and player.
import { LEAGUES, COUNTRY_BY_ID } from '../../data/index.js';
import { SQUADS } from '../../data/squads/index.js';
import { ASSOCIATIONS } from '../../data/europe.js';
import { brandName } from '../../data/brands.js';
import { createRng } from '../rng.js';
import { generateFirstTeam, generateYouth, playerFromData } from './generate.js';

export function buildWorld(seed, startYear) {
  const rng = createRng(seed);
  const world = { leagues: {}, clubs: {}, players: {}, nextPlayerId: 1 };
  for (const league of LEAGUES) {
    const country = COUNTRY_BY_ID[league.country];
    const foreign = Object.entries(country.foreign);
    world.leagues[league.id] = {
      id: league.id,
      country: league.country,
      name: brandName(league.id, league.name),
      tier: league.tier,
      cycles: league.cycles || 2,
      clubIds: league.clubs.map((club) => club.id),
    };
    for (const club of league.clubs) {
      const ctx = { country, foreign, tier: league.tier, level: club.level, startYear };
      addClub(world, rng, league, club, ctx);
    }
  }
  addBackgroundClubs(world, rng, startYear);
  return world;
}

const BACKGROUND_FOREIGN = [['BRA', 3], ['SRB', 1], ['NGA', 1], ['POR', 1], ['ESP', 1], ['CRO', 1], ['GHA', 1], ['ARG', 1]];

// Clubs of associations whose leagues are not played: European cups only.
export function addBackgroundClubs(world, rng, startYear) {
  for (const association of ASSOCIATIONS) {
    for (const [short, name, background, text, level] of association.clubs) {
      const club = { id: `${association.code}_${short}`, short, name, colors: [background, text], stadium: '', level };
      const country = { id: association.code, domestic: { 1: 0.7 }, foreign: {} };
      const ctx = { country, foreign: BACKGROUND_FOREIGN, tier: 1, level, startYear, compact: true };
      const players = [...generateFirstTeam(rng, ctx), ...generateYouth(rng, ctx)];
      world.clubs[club.id] = {
        ...club, leagueId: null, country: association.code, background: true,
        playerIds: players.map((player) => addPlayer(world, player, club.id)),
      };
    }
  }
}

// Generation context of an existing club (youth intake, emergency signings).
export function squadContext(game, club, startYear) {
  if (club.background) {
    const country = { id: club.country, domestic: { 1: 0.7 }, foreign: {} };
    return { country, foreign: BACKGROUND_FOREIGN, tier: 1, level: club.level, startYear, compact: true };
  }
  const country = COUNTRY_BY_ID[club.country];
  const tier = game.leagues[club.leagueId]?.tier || 1;
  return { country, foreign: Object.entries(country.foreign), tier, level: club.level, startYear };
}

function addClub(world, rng, league, club, ctx) {
  const realSquad = SQUADS[club.id];
  const firstTeam = realSquad
    ? realSquad.map((row) => playerFromData(rng, row, ctx.startYear))
    : generateFirstTeam(rng, ctx);
  const players = [...firstTeam, ...generateYouth(rng, ctx)];
  world.clubs[club.id] = {
    ...club,
    colors: [...club.colors],
    leagueId: league.id,
    country: league.country,
    playerIds: players.map((player) => addPlayer(world, player, club.id)),
  };
}

function addPlayer(world, player, clubId) {
  const id = `p${world.nextPlayerId}`;
  world.nextPlayerId += 1;
  world.players[id] = { id, ...player, clubId };
  return id;
}
