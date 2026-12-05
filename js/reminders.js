// Reminders for the user: contracts that run out this summer (once a season,
// from January).
import { addMessage } from './inbox.js';

export function expiringContracts(game) {
  const club = game.clubs[game.userClubId];
  const year = game.season.startYear;
  return club.playerIds.map((id) => game.players[id]).filter((p) => p.contract && !p.loan && p.contract.until <= year + 1);
}

export function contractReminder(game) {
  const year = game.season.startYear;
  if (game.contractReminder === year || game.date < `${year + 1}-01-01`) return;
  game.contractReminder = year;
  const players = expiringContracts(game);
  if (!players.length) return;
  addMessage(game, {
    type: 'contract', title: 'Контракти закінчуються влітку',
    text: `${players.map((p) => p.name).join(', ')}. Продовжити можна тут або в «Склад → Контракти».`,
    data: { route: '/squad/contracts' },
  });
}
