// In-memory session: which slot is open and its game object.
import { saveSlot, loadSlot, getLastSlot } from './save.js';
import { buildWorld } from './world/build.js';
import { MODES } from './manager.js';
import { initCareerState } from './season/init.js';
import { attachNations } from './nations/teams.js';

const START_YEAR = 2025;

let session = null;

export function getSession() {
  return session;
}

export function setSession(slot, game) {
  attachNations(game);
  session = { slot, game };
}

export function clearSession() {
  session = null;
}

// setup: { managerName, mode, archetype, stars, clubId }
export function createGame(setup) {
  const careerId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const world = buildWorld(careerId, START_YEAR);
  const game = {
    careerId,
    createdAt: Date.now(),
    mode: setup.mode,
    manager: {
      name: setup.managerName,
      archetype: setup.archetype,
      stars: { ...setup.stars },
      reputation: MODES[setup.mode].reputation,
    },
    season: { startYear: START_YEAR },
    userClubId: setup.clubId,
    ...world,
  };
  initCareerState(game);
  return game;
}

export function userClub(game) {
  return game.clubs[game.userClubId];
}

export function clubPlayers(game, clubId) {
  return game.clubs[clubId].playerIds.map((id) => game.players[id]);
}

export async function persist() {
  if (!session) return;
  await saveSlot(session.slot, session.game);
}

// After a page reload the session is gone; reopen the last played slot.
export async function resumeLastSlot() {
  try {
    const slot = await getLastSlot();
    if (!slot) return false;
    setSession(slot, await loadSlot(slot));
    return true;
  } catch (error) {
    console.warn('Could not resume last slot', error);
    return false;
  }
}
