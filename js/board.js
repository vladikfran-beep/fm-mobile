// The board watches the money: warnings when the balance goes deep red.
import { addMessage } from './inbox.js';
import { formatMoney } from './economy.js';

const WARNING_EVERY_DAYS = 56;

export function boardCheck(game) {
  const club = game.clubs[game.userClubId];
  const { balance, revenue } = club.finance;
  if (balance >= -0.25 * revenue) return;
  const last = game.lastBoardWarning ? Date.parse(game.lastBoardWarning) : 0;
  if (Date.parse(game.date) - last < WARNING_EVERY_DAYS * 86400000) return;
  game.lastBoardWarning = game.date;
  game.boardWarnings = (game.boardWarnings || 0) + 1;
  addMessage(game, {
    type: 'board',
    title: 'Рада директорів незадоволена',
    text: `Баланс клубу ${formatMoney(balance)}. Скороти зарплати або продай гравців — інакше рада може тебе звільнити.`,
  });
}
