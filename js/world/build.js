// Builds the whole playable world for a new career: every league, club and player.
import { LEAGUES, COUNTRY_BY_ID } from '../../data/index.js';
import { SQUADS } from '../../data/squads/index.js';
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
      name: league.name,
      tier: league.tier,
      cycles: league.cycles || 2,
      clubIds: league.clubs.map((club) => club.id),
    };
    for (const club of league.clubs) {
      const ctx = { country, foreign, tier: league.tier, level: club.level, startYear };
      addClub(world, rng, league, club, ctx);
    }
  }
  return world;
}

function addClub(world, rng, league, club, ctx) {
  const realSquad = SQUADS[club.id];
  const firstTeam = realSquad
    ? realSquad.map((row) => playerFromData(rng, row))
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
