// National teams in the daily flow: call-ups a week before each window,
// news for the user, the user's own national team.
import { addDays } from '../season/dates.js';
import { addMessage } from '../inbox.js';
import { callUp, nationPools } from './teams.js';
import { isNationalComp } from './competitions.js';

export function windowKey(date) {
  const month = date.slice(5, 7);
  return month === '06' || month === '07' ? `${date.slice(0, 4)}-summer` : date.slice(0, 7);
}

export function nationalCallUps(game) {
  if (!game.intl) return;
  const until = addDays(game.date, 7);
  const called = [];
  let pools = null;
  for (const date of game.season.dayList) {
    if (date < game.date) continue;
    if (date > until) break;
    for (const id of game.season.days[date]) {
      const f = game.season.fixtures[id];
      if (f.result || !isNationalComp(game, f.comp)) continue;
      for (const teamId of [f.home, f.away]) {
        const team = game.clubs[teamId];
        if (!team || team.window === windowKey(date)) continue;
        pools = pools || nationPools(game);
        if (callUp(game, team, windowKey(date), pools)) called.push(team);
      }
    }
  }
  if (called.length) callUpNews(game, called);
}

function callUpNews(game, teams) {
  const mine = [];
  for (const team of teams) {
    for (const id of team.playerIds) if (game.players[id]?.clubId === game.userClubId) mine.push(`${game.players[id].name} (${team.name})`);
  }
  if (mine.length) addMessage(game, { type: 'news', title: 'Виклики до збірних', text: `Твої гравці поїдуть на матчі збірних: ${mine.join(', ')}.` });
  const own = teams.find((team) => team.id === game.userNationId);
  if (own) addMessage(game, { type: 'news', title: `Збірна ${own.name}: склад оголошено`, text: 'Асистент оголосив склад на збір. Його можна змінити до першого матчу.', data: { route: '/nation' } });
}
