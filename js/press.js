// Press conferences before big matches: the answer sets the squad's mood
// at once; bold words are judged by the result afterwards.
import { standings } from './season/season.js';
import { addMessage } from './inbox.js';

const ANSWERS = {
  crisis: [
    ['confident', 'Ми виграємо — я вірю в цих гравців', 6],
    ['demanding', 'Гравці мають показати характер', -2],
    ['calm', 'Працюємо далі, без паніки', 2],
  ],
  underdog: [
    ['confident', 'Ми тут, щоб перемогти', 5],
    ['calm', 'Шанси є, будемо боротися', 2],
    ['modest', 'Для нас це гарний досвід', -2],
  ],
  big: [
    ['confident', 'Ми готові й виграємо', 5],
    ['calm', 'Шануємо суперника, але граємо на перемогу', 3],
    ['modest', 'Головне — зіграти без помилок', 0],
  ],
};

const QUESTIONS = {
  crisis: (o) => `Команда програла кілька матчів поспіль. Як вийти з кризи проти «${o}»?`,
  underdog: (o) => `«${o}» — явний фаворит. Чи є у вас шанси?`,
  final: (o) => `Вирішальний матч проти «${o}». Що скажете вболівальникам?`,
  europe: (o) => `Єврокубковий вечір проти «${o}». Які очікування?`,
  top: (o) => `Битва лідерів проти «${o}». Наскільки важливий цей матч?`,
};

// What makes a match big enough for the press; null for ordinary ones.
export function pressTopic(game, fixture) {
  const club = game.clubs[game.userClubId];
  const opponent = game.clubs[fixture.home === club.id ? fixture.away : fixture.home];
  if ((club.recent || []).slice(0, 3).filter((r) => r === 'L').length === 3) return 'crisis';
  if (fixture.round === 'Фінал' || fixture.round === 'Півфінал') return 'final';
  if (opponent.level >= club.level + 3) return 'underdog';
  if (game.competitions?.[fixture.comp]?.kind === 'europe') return 'europe';
  if (game.leagues[fixture.comp] && (club.played || 0) >= 8) {
    const table = standings(game, fixture.comp).slice(0, 4).map((row) => row.clubId);
    if (table.includes(club.id) && table.includes(opponent.id)) return 'top';
  }
  return null;
}

export function pressQuestion(game, fixture) {
  if (game.intl?.comps?.[fixture.comp]) return null;
  const topic = pressTopic(game, fixture);
  if (!topic) return null;
  const club = game.clubs[game.userClubId];
  const opponent = game.clubs[fixture.home === club.id ? fixture.away : fixture.home];
  const answers = ANSWERS[topic] || ANSWERS.big;
  return { topic, text: QUESTIONS[topic](opponent.name), answers: answers.map(([id, label, morale]) => ({ id, label, morale })) };
}

export function answerPress(game, fixture, answerId) {
  const question = pressQuestion(game, fixture);
  const answer = question?.answers.find((item) => item.id === answerId);
  if (!answer) return;
  for (const id of game.clubs[game.userClubId].playerIds) moraleShift(game.players[id], answer.morale);
  game.press = { fixtureId: fixture.id, tone: answer.id, settled: false };
}

function moraleShift(player, delta) {
  player.morale = Math.max(0, Math.min(100, (player.morale ?? 60) + delta));
}

// After the match: bold promises are rewarded or punished by the press.
export function settlePress(game) {
  const press = game.press;
  if (!press || press.settled) return;
  const fixture = game.season.fixtures.find((f) => f.id === press.fixtureId);
  if (!fixture) { game.press = null; return; }
  if (!fixture.result) return;
  press.settled = true;
  const home = fixture.home === game.userClubId;
  const [mine, theirs] = home ? fixture.result : [fixture.result[1], fixture.result[0]];
  const won = mine > theirs;
  const lost = mine < theirs;
  const club = game.clubs[game.userClubId];
  if (press.tone === 'confident' && (won || lost)) {
    game.manager.reputation = Math.max(0, Math.min(100, game.manager.reputation + (won ? 1 : -1)));
    for (const id of club.playerIds) moraleShift(game.players[id], won ? 3 : -3);
    addMessage(game, { type: 'news', title: won ? 'Преса: слово дотримано' : 'Преса: гучні слова не справдилися', text: won ? 'Впевненість тренера передалася команді. Репутація +1.' : 'Після гучної заяви — поразка. Репутація −1.' });
  } else if (press.tone === 'modest' && won) {
    for (const id of club.playerIds) moraleShift(game.players[id], 4);
  }
}
