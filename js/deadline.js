// Transfer deadline day (1 September, 2 February): a warning three days
// before, then a last rush of deals and a round-up of the biggest moves.
import { addDays } from './season/dates.js';
import { addMessage } from './inbox.js';
import { formatMoney } from './economy.js';
import { deadlineRush } from './transfers.js';
import { createRng } from './rng.js';

export function deadlineDates(game) {
  const year = game.season.startYear;
  return [`${year}-09-01`, `${year + 1}-02-02`];
}

// Days left until the next deadline (0 = today), or null when far away.
export function daysToDeadline(game) {
  for (const date of deadlineDates(game)) {
    const days = Math.round((Date.parse(date) - Date.parse(game.date)) / 86400000);
    if (days >= 0 && days <= 3) return days;
  }
  return null;
}

export function transferDeadline(game) {
  for (const date of deadlineDates(game)) {
    if (game.date >= addDays(date, -3) && game.date < date && game.deadlineWarn !== date) {
      game.deadlineWarn = date;
      addMessage(game, { type: 'deadline', title: 'Скоро дедлайн', text: 'Трансферне вікно закривається за кілька днів — останній шанс підсилитися або продати.', data: { route: '/market' } });
    }
    if (game.date >= date && game.date <= addDays(date, 10) && game.deadlineDone !== date) {
      game.deadlineDone = date;
      deadlineRush(game, createRng(`${game.careerId}-deadline-${date}`));
      roundUp(game, date);
    }
  }
}

function roundUp(game, date) {
  const since = addDays(date, -3);
  const deals = (game.transferLog || []).filter((d) => d.date >= since && d.fee > 0).sort((a, b) => b.fee - a.fee).slice(0, 5);
  if (!deals.length) return;
  addMessage(game, {
    type: 'news', title: '⏰ День дедлайну: головні трансфери',
    text: deals.map((d) => `${d.name}: ${game.clubs[d.from]?.name || '—'} → ${game.clubs[d.to]?.name || '—'}, ${formatMoney(d.fee)}`).join('; '),
    data: { route: '/market/news' },
  });
}
