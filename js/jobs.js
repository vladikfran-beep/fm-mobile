// Mid-season job offers: a bigger club in crisis sacks its coach and calls
// the user. Accepting moves the career to that club at once.
import { standings } from './season/season.js';
import { expectedPosition } from './season/review.js';
import { maxClubLevel } from './manager.js';
import { addMessage } from './inbox.js';
import { createRng } from './rng.js';

const OFFER_MONTHS = [11, 12, 1, 2, 3];

export function midSeasonOffer(game) {
  const year = game.season.startYear;
  if (game.midJob === year || Number(game.date.slice(8, 10)) > 7 || !OFFER_MONTHS.includes(Number(game.date.slice(5, 7)))) return;
  const rng = createRng(`${game.careerId}-midjob-${game.date.slice(0, 7)}`);
  const club = game.clubs[game.userClubId];
  const doingWell = leagueScore(game, club) >= 2 || game.manager.reputation >= 70;
  if (!doingWell || !rng.chance(0.35)) return;
  const limit = Math.min(club.level + 10, maxClubLevel(game.manager.reputation));
  const near = (c) => (c.country === club.country ? 0 : 1);
  const crisis = Object.values(game.clubs)
    .filter((c) => !c.background && c.leagueId && c.id !== club.id && c.level >= club.level + 2 && c.level <= limit)
    .filter((c) => leagueScore(game, c) <= -4)
    .sort((a, b) => near(a) - near(b) || b.level - a.level);
  const target = crisis[0];
  if (!target) return;
  game.midJob = year;
  const position = leaguePosition(game, target);
  addMessage(game, {
    type: 'job', title: `${target.name} пропонує роботу`,
    text: `«${target.name}» звільнив тренера: ${position} місце при очікуваному ${expectedPosition(game, game.leagues[target.leagueId], target.id)}. Рада клубу хоче, щоб ти очолив команду вже зараз.`,
    data: { clubId: target.id, mid: true },
  });
}

function leaguePosition(game, club) {
  return standings(game, club.leagueId).findIndex((row) => row.clubId === club.id) + 1;
}

// Positive: above expectations; negative: below.
function leagueScore(game, club) {
  const league = game.leagues[club.leagueId];
  if (!league || (club.played || 0) < 8) return 0;
  return expectedPosition(game, league, club.id) - leaguePosition(game, club);
}

export function acceptMidJob(game, message) {
  const target = game.clubs[message.data?.clubId];
  if (!target || message.resolved) return false;
  const old = game.clubs[game.userClubId];
  const table = standings(game, old.leagueId);
  const position = table.findIndex((row) => row.clubId === old.id) + 1;
  game.history = [...(game.history || []), {
    year: game.season.startYear, clubId: old.id, leagueId: old.leagueId, position, points: table[position - 1]?.pts || 0,
    trophies: [], promoted: false, relegated: false, left: game.date,
  }];
  for (const id of old.playerIds) { game.players[id].talk = null; game.players[id].promise = null; }
  old.autoPick = false;
  old.lineup = null;
  game.userClubId = target.id;
  target.autoPick = true;
  target.lineup = null;
  game.manager.reputation = Math.min(100, game.manager.reputation + 2);
  game.boardWarnings = 0;
  game.press = null;
  for (const item of game.inbox || []) if (item.type === 'offer' && !item.resolved) item.resolved = true;
  message.resolved = true;
  return true;
}
