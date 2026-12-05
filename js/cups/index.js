// Season competitions besides the leagues: domestic cups, super cups and the
// three UEFA club competitions. Set up once per season, advanced after every
// played day.
import { createRng } from '../rng.js';
import { addDays } from '../season/dates.js';
import { setupDomesticCups, progressDomestic } from './domestic.js';
import { initAssociations, setupEurope, processEuropeanDay, progressEurope, europeTable } from './europe.js';
import { setupPlayoffs, progressPlayoff } from '../season/playoffs.js';
import { setupInternational, progressNations } from '../nations/competitions.js';

export function setupSeasonCompetitions(game) {
  const rng = createRng(`${game.careerId}-comps-${game.season.startYear}`);
  game.competitions = {};
  if (!game.associations) initAssociations(game);
  setupEurope(game, rng);
  setupDomesticCups(game, rng);
  setupInternational(game);
  game.date = addDays(game.season.dayList[0], -7);
}

export function progressCompetitions(game, date) {
  if (!game.competitions) return;
  const rng = createRng(`${game.careerId}-cups-${date}`);
  processEuropeanDay(game, date);
  for (const comp of Object.values(game.competitions)) {
    if (comp.kind === 'europe') progressEurope(game, comp, rng);
    else if (comp.kind === 'playoff') progressPlayoff(game, comp, rng);
    else progressDomestic(game, comp, rng);
  }
  setupPlayoffs(game);
  progressNations(game);
}

// Competitions a club takes part in this season (for the calendar and tables).
export function clubCompetitions(game, clubId) {
  return Object.values(game.competitions || {}).filter((comp) => (
    comp.kind === 'europe' ? comp.clubs.includes(clubId)
      : comp.rounds.some((round) => round.ties.some((tie) => tie.a === clubId || tie.b === clubId)) || comp.byes.includes(clubId)
  ));
}

// Where a club stands in a competition, in a few words.
export function competitionStatus(game, comp, clubId) {
  if (comp.winner === clubId) return 'Переможець 🏆';
  if (comp.kind === 'europe' && comp.stage === 'league') {
    const table = europeTable(game, comp.id);
    const index = table.findIndex((row) => row.clubId === clubId);
    return table[index].p ? `Загальний етап · ${index + 1} місце` : 'Загальний етап';
  }
  for (let i = comp.rounds.length - 1; i >= 0; i -= 1) {
    const tie = comp.rounds[i].ties.find((t) => t.a === clubId || t.b === clubId);
    if (!tie) continue;
    if (!tie.winner) return comp.rounds[i].name;
    return tie.winner === clubId ? `Пройшли: ${comp.rounds[i].name}` : `Вибули: ${comp.rounds[i].name}`;
  }
  if (comp.top8?.includes(clubId)) return 'Одразу в 1/8 фіналу';
  if (comp.byes?.includes(clubId)) return 'Стартують з наступного раунду';
  return comp.kind === 'europe' ? 'Вибули на загальному етапі' : '';
}
