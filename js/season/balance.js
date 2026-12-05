// World balance: the average rating of club players at the start of the
// career is the target. If the world drifts above it (players improving
// faster than they decline), youth growth slows, decline speeds up and new
// players arrive a little weaker — and the other way round.
import { overall } from '../players.js';

export function measureWorld(game) {
  let sum = 0;
  let count = 0;
  for (const player of Object.values(game.players)) {
    if (!player.clubId) continue;
    sum += overall(player);
    count += 1;
  }
  game.worldAvg = count ? sum / count : 60;
  if (game.worldBase == null) game.worldBase = game.worldAvg;
}

// Positive: the world is stronger than at the start.
export function worldDrift(game) {
  return game.worldAvg != null && game.worldBase != null ? Math.max(-3, Math.min(3, game.worldAvg - game.worldBase)) : 0;
}
