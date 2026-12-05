// Player conversations: key players who don't play, youngsters who want
// minutes, stars asking for a raise. Promises are checked later; a broken
// promise ends with a transfer request.
import { weightedRating } from './players.js';
import { addMessage } from './inbox.js';
import { addDays } from './season/dates.js';
import { baseWage, transferWindowOpen } from './economy.js';
import { minutesShare } from './development.js';
import { loanOut } from './transfers.js';

const COOLDOWN_DAYS = 70;

export const TALKS = {
  minutes: {
    title: 'хоче більше грати',
    text: 'Незадоволений ігровим часом і хоче знати, чи є він у твоїх планах.',
    answers: [
      { id: 'promise', label: 'Обіцяю більше ігрового часу', hint: 'Мораль ↑↑. Дай ≥ 50% хвилин за 6 тижнів, інакше попросить трансфер.' },
      { id: 'fight', label: 'Борись за місце на тренуваннях', hint: 'Молоді сприймуть нормально, досвідчені — образяться.' },
      { id: 'sell', label: 'Можеш шукати новий клуб', hint: 'Гравця буде виставлено на трансфер.' },
    ],
  },
  youth: {
    title: 'хоче шанс в основі',
    text: 'Молодий гравець мало грає і просить шанс або оренду, щоб розвиватися.',
    answers: [
      { id: 'promise', label: 'Обіцяю шанс у матчах', hint: 'Мораль ↑. Дай ≥ 25% хвилин за 8 тижнів (допоможе «Шанс молоді»).' },
      { id: 'loan', label: 'Віддамо в оренду для розвитку', hint: 'Лише коли відкрите трансферне вікно.' },
      { id: 'patience', label: 'Терпіння — твій час прийде', hint: 'Мораль трохи ↓.' },
    ],
  },
  wage: {
    title: 'просить підвищення',
    text: 'Чудово грає і вважає, що заслуговує на більшу зарплату.',
    answers: [
      { id: 'renew', label: 'Обговоримо новий контракт', hint: 'Відкриє переговори про контракт.' },
      { id: 'summer', label: 'Повернемось до цього влітку', hint: 'Обіцянка: підвищити зарплату до 1 червня.' },
      { id: 'refuse', label: 'Контракт є контракт', hint: 'Мораль ↓↓.' },
    ],
  },
};

// Weekly, user's club only: at most one new request per week.
export function playerTalks(game) {
  const club = game.clubs[game.userClubId];
  if ((club.played || 0) < 5) return;
  if (game.lastTalk && Date.parse(game.date) - Date.parse(game.lastTalk) < 21 * 86400000) return;
  const year = game.season.startYear;
  const players = club.playerIds.map((id) => game.players[id]);
  const key = new Set([...players].sort((a, b) => weightedRating(b.pos, b.attrs) - weightedRating(a.pos, a.attrs)).slice(0, 14).map((p) => p.id));
  const free = players.filter((p) => !p.youth && !p.talk && !p.promise && !p.injury
    && (!p.talkedAt || Date.parse(game.date) - Date.parse(p.talkedAt) > COOLDOWN_DAYS * 86400000));
  const pick = free.find((p) => wantsRaise(club, p, year))
    || free.find((p) => key.has(p.id) && year - p.born >= 22 && (p.morale ?? 60) < 50 && minutesShare(club, p) < 0.35)
    || free.find((p) => year - p.born <= 21 && year - p.born >= 18 && p.pot >= club.level + 3 && club.played >= 8 && minutesShare(club, p) < 0.15);
  if (!pick) return;
  const kind = wantsRaise(club, pick, year) ? 'wage' : year - pick.born <= 21 ? 'youth' : 'minutes';
  pick.talk = { kind, date: game.date };
  game.lastTalk = game.date;
  addMessage(game, { type: 'talk', title: `${pick.name} ${TALKS[kind].title}`, text: TALKS[kind].text, data: { route: `/talk/${pick.id}`, playerId: pick.id } });
}

function wantsRaise(club, player, year) {
  const s = player.stats;
  return s.apps >= 10 && s.ratingSum / s.apps >= 7.2 && player.contract && !player.loan
    && player.contract.until >= year + 2 && player.contract.wage < baseWage(player, club.wageScale || 1) * 0.75;
}

const shift = (player, delta) => { player.morale = Math.max(0, Math.min(100, (player.morale ?? 60) + delta)); };

// Applies the chosen answer; returns a short result text and an optional
// route to continue (contract talks).
export function answerTalk(game, player, answerId) {
  const club = game.clubs[game.userClubId];
  const kind = player.talk?.kind;
  if (!kind) return { text: 'Розмова вже відбулася.' };
  const age = game.season.startYear - player.born;
  const result = ANSWERS[`${kind}:${answerId}`]?.(game, club, player, age);
  if (!result) return { text: 'Невідома відповідь.' };
  player.talk = null;
  player.talkedAt = game.date;
  for (const message of game.inbox || []) if (message.data?.playerId === player.id && message.type === 'talk') message.resolved = true;
  return result;
}

function minutesPromise(game, club, player, need, days) {
  player.promise = { kind: 'minutes', until: addDays(game.date, days), need, mins: player.stats.mins || 0, played: club.played || 0 };
}

const ANSWERS = {
  'minutes:promise': (game, club, player) => { shift(player, 20); minutesPromise(game, club, player, 0.5, 42); return { text: `${player.name} задоволений. Пообіцяно більше ігрового часу.` }; },
  'minutes:fight': (game, club, player, age) => { shift(player, age <= 23 ? 5 : -12); return { text: age <= 23 ? `${player.name} прийняв виклик.` : `${player.name} ображений.` }; },
  'minutes:sell': (game, club, player) => { player.listed = true; shift(player, 5); return { text: `${player.name} виставлений на трансфер.` }; },
  'youth:promise': (game, club, player) => { shift(player, 15); minutesPromise(game, club, player, 0.25, 56); return { text: `${player.name} чекає на свій шанс.` }; },
  'youth:loan': (game, club, player) => youthLoan(game, player),
  'youth:patience': (game, club, player) => { shift(player, -5); return { text: `${player.name} трохи розчарований.` }; },
  'wage:renew': (game, club, player) => { shift(player, 5); return { text: 'Переходимо до переговорів.', route: `/renew/${player.id}` }; },
  'wage:summer': (game, club, player) => { shift(player, -3); player.promise = { kind: 'wage', until: `${game.season.startYear + 1}-06-01`, wage: player.contract.wage }; return { text: `${player.name} чекатиме до літа.` }; },
  'wage:refuse': (game, club, player) => { shift(player, -15); return { text: `${player.name} незадоволений відмовою.` }; },
};

function youthLoan(game, player) {
  if (!transferWindowOpen(game.date)) {
    minutesPromise(game, game.clubs[game.userClubId], player, 0.25, 56);
    return { text: 'Трансферне вікно закрите — пообіцяли шанс у матчах до наступного вікна.' };
  }
  const result = loanOut(game, player.id);
  return { text: result.status === 'loaned' ? `${player.name} поїхав в оренду до ${game.clubs[result.clubId].name}.` : 'Не знайшлося клубу для оренди — гравець залишається.' };
}

// Weekly: due promises are judged; kept ones lift morale, broken ones end
// with a transfer request and hurt the trust of the dressing room.
export function checkPromises(game) {
  const club = game.clubs[game.userClubId];
  for (const id of club.playerIds) {
    const player = game.players[id];
    if (player.talk && Date.parse(game.date) - Date.parse(player.talk.date) > 21 * 86400000) ignoreTalk(game, player);
    const promise = player.promise;
    if (!promise || game.date < promise.until) continue;
    player.promise = null;
    const kept = promise.kind === 'wage'
      ? (player.contract?.wage || 0) >= promise.wage * 1.1
      : ((player.stats.mins || 0) - promise.mins) / Math.max(90, ((club.played || 0) - promise.played) * 90) >= promise.need;
    if (kept) {
      shift(player, 10);
      addMessage(game, { type: 'news', title: `${player.name}: обіцянку виконано`, text: 'Гравець задоволений і довіряє тобі.', data: { route: `/player/${player.id}` } });
      continue;
    }
    shift(player, -25);
    player.listed = true;
    for (const other of club.playerIds) if (other !== id) shift(game.players[other], -2);
    addMessage(game, { type: 'talk', title: `${player.name} просить трансфер`, text: 'Обіцянку не виконано. Гравець виставлений на трансфер, у роздягальні менше довіри.', data: { route: `/player/${player.id}` } });
  }
}

// No answer for three weeks: the player feels ignored.
function ignoreTalk(game, player) {
  player.talk = null;
  player.talkedAt = game.date;
  shift(player, -8);
  for (const message of game.inbox || []) if (message.data?.playerId === player.id && message.type === 'talk') message.resolved = true;
}
