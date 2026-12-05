// The user as a national team coach (alongside the club).
import { canManage } from '../manager.js';
import { addMessage } from '../inbox.js';
import { autoSquad } from './teams.js';

export function nationVacancies(game) {
  const home = game.clubs[game.userClubId].country;
  const first = (team) => (team.nat === home ? 0 : team.nat === 'UKR' ? 1 : 2);
  return Object.values(game.nationalTeams || {})
    .sort((a, b) => first(a) - first(b) || b.level - a.level)
    .map((team) => ({ team, open: canManage(game.mode, game.manager.reputation, team.level + 4) }));
}

export function takeNation(game, teamId) {
  const team = game.clubs[teamId];
  if (!team?.national) return false;
  if (game.userNationId) leaveNation(game);
  game.userNationId = team.id;
  team.autoPick = true;
  team.picks = null;
  addMessage(game, { type: 'job', title: `Ти — головний тренер збірної: ${team.name}`, text: 'Склад на збори оголошуєш ти (або асистент). Матчі збірної з\'являтимуться у «Матчі».', data: { route: '/nation' } });
  return true;
}

export function leaveNation(game) {
  const team = game.clubs[game.userNationId];
  if (team) { team.autoPick = false; team.picks = null; }
  game.userNationId = null;
}

// Manual call-up: toggling a player in or out of the squad (max 26).
export function togglePick(game, team, playerId) {
  const current = team.picks || [...(team.playerIds.length ? team.playerIds : autoSquad(game, team.nat))];
  team.picks = current.includes(playerId) ? current.filter((id) => id !== playerId) : current.length < 26 ? [...current, playerId] : current;
  if (team.window) team.playerIds = [...team.picks];
}

export function resetPicks(game, team) {
  team.picks = null;
  if (team.window) team.playerIds = autoSquad(game, team.nat);
}
