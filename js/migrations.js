// Save migrations. Key = schema version to migrate FROM; value turns a game
// of that version into the next one. Never edit a step once released.
import { buildWorld } from './world/build.js';
import { archetypeStars, MODES } from './manager.js';
import { initCareerState } from './season/init.js';
import { generateStaff } from './staff.js';

export const MIGRATIONS = {
  // v1 (stage 1): only Premier League clubs, no players.
  // v2: full world with players, game mode and manager stars.
  1: (game) => {
    const world = buildWorld(game.careerId, game.season.startYear);
    const clubId = `ENG_${game.userClubId}`;
    return {
      careerId: game.careerId,
      createdAt: game.createdAt,
      mode: 'free',
      manager: {
        name: game.manager.name,
        archetype: 'balanced',
        stars: archetypeStars('balanced', 'free'),
        reputation: MODES.free.reputation,
      },
      season: { startYear: game.season.startYear },
      userClubId: world.clubs[clubId] ? clubId : 'ENG_ARS',
      ...world,
    };
  },
  // v3: player condition/form/stats, club tactics, season fixtures and calendar.
  2: (game) => {
    initCareerState(game);
    return game;
  },
  // v4: coaching staff, training settings, matches-played counter.
  3: (game) => {
    for (const club of Object.values(game.clubs)) {
      club.training = club.training || { focus: 'balanced', intensity: 2 };
      club.played = club.played || 0;
    }
    if (!game.staff) generateStaff(game);
    return game;
  },
};
