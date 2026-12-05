// Loans seen from the user's club: players taken on loan and players sent
// out, their numbers since the loan began, and calling a player back.
// Rule: the club a player is on loan at pays his whole contract wage. He sits
// in that club's squad, so its weekly wage bill counts him and his own club
// pays nothing until he returns.
import { overall } from './players.js';
import { transferWindowOpen } from './economy.js';

// Snapshot taken when a loan starts; the loan's numbers are counted from it.
export function loanStart(game, player) {
  const stats = player.stats || {};
  return {
    date: game.date, ovr: overall(player),
    apps: stats.apps || 0, goals: stats.goals || 0, assists: stats.assists || 0, ratingSum: stats.ratingSum || 0,
  };
}

export function loanStats(player) {
  const stats = player.stats || {};
  const start = player.loan?.start || {};
  const apps = Math.max(0, (stats.apps || 0) - (start.apps || 0));
  const ratingSum = (stats.ratingSum || 0) - (start.ratingSum || 0);
  return {
    apps,
    goals: Math.max(0, (stats.goals || 0) - (start.goals || 0)),
    assists: Math.max(0, (stats.assists || 0) - (start.assists || 0)),
    rating: apps ? ratingSum / apps : 0,
    growth: start.ovr == null ? 0 : overall(player) - start.ovr,
  };
}

// Players on loan at the user's club and the user's players out on loan.
export function userLoans(game) {
  const me = game.userClubId;
  const loans = Object.values(game.players).filter((player) => player.loan);
  const byRating = (a, b) => overall(b) - overall(a);
  return {
    inbound: loans.filter((player) => player.clubId === me).sort(byRating),
    outbound: loans.filter((player) => player.loan.from === me).sort(byRating),
  };
}

export const loanWage = (player) => player.contract?.wage || 0;

// The user's own player comes back early (transfer window only).
export function recallLoan(game, playerId) {
  const player = game.players[playerId];
  if (!player?.loan || player.loan.from !== game.userClubId) return { status: 'invalid' };
  if (!transferWindowOpen(game.date)) return { status: 'closed' };
  const at = game.clubs[player.clubId];
  const home = game.clubs[player.loan.from];
  at.playerIds = at.playerIds.filter((id) => id !== player.id);
  if (at.lineup) at.lineup = null;
  home.playerIds.push(player.id);
  home.lineup = null;
  player.clubId = home.id;
  player.loan = null;
  return { status: 'recalled', clubId: at.id };
}
