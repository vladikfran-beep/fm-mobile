// In-memory session: which slot is open and its game object.
import { league as eng1, clubs as eng1Clubs } from '../data/leagues/eng1.js';
import { saveSlot, loadSlot, getLastSlot } from './save.js';

const START_YEAR = 2025;

let session = null;

export function getSession() {
  return session;
}

export function setSession(slot, game) {
  session = { slot, game };
}

export function clearSession() {
  session = null;
}

export function startingClubs() {
  return eng1Clubs;
}

export function createGame(managerName, clubId) {
  const clubs = {};
  for (const club of eng1Clubs) clubs[club.id] = { ...club, leagueId: eng1.id };
  return {
    careerId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
    manager: { name: managerName },
    season: { startYear: START_YEAR },
    userClubId: clubId,
    leagues: { [eng1.id]: { ...eng1, clubIds: eng1Clubs.map((club) => club.id) } },
    clubs,
  };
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
