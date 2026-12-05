// National cups, league cups and super cups of the playable countries.
import { scheduleRound, randomPairs, finishRound, roundName } from './knockout.js';
import { addDays, weekday } from '../season/dates.js';
import { clubRevenue, niceAmount } from '../economy.js';
import { addMessage } from '../inbox.js';
import { brandName } from '../../data/brands.js';

const CUP_NAMES = {
  ENG: 'Кубок Англії', ESP: 'Кубок Короля', ITA: 'Кубок Італії', GER: 'Кубок Німеччини', FRA: 'Кубок Франції',
  POR: 'Кубок Португалії', NED: 'Кубок Нідерландів', BEL: 'Кубок Бельгії', TUR: 'Кубок Туреччини',
  SCO: 'Кубок Шотландії', UKR: 'Кубок України',
};
const LEAGUE_CUPS = { ENG: 'Кубок ліги', SCO: 'Кубок шотландської ліги', POR: 'Кубок португальської ліги' };
// Two-club super cups; Spain and Italy play a four-club final tournament.
const SUPER_CUPS = { ENG: 2, ESP: 4, ITA: 4, GER: 2, FRA: 2, POR: 2, NED: 2, BEL: 2, TUR: 4 };
const SUPER_SEMIS = { ESP: '01-07', ITA: '12-18', TUR: '01-06' };

const SUPER_NAMES = {
  ENG: 'Суперкубок Англії', ESP: 'Суперкубок Іспанії', ITA: 'Суперкубок Італії', GER: 'Суперкубок Німеччини',
  FRA: 'Суперкубок Франції', POR: 'Суперкубок Португалії', NED: 'Суперкубок Нідерландів', BEL: 'Суперкубок Бельгії',
  TUR: 'Суперкубок Туреччини',
};

const CUP_ANCHORS = ['08-26', '09-23', '10-28', '12-02', '01-13', '02-10', '03-03', '04-21', '05-12'];
const LEAGUE_CUP_ANCHORS = ['08-13', '08-27', '09-24', '10-29', '12-17', '01-14', '02-04', '03-15'];

// Nearest given weekday to month-day in the season that starts in `year`.
export function seasonDate(year, monthDay, day) {
  const month = Number(monthDay.slice(0, 2));
  const date = `${month >= 7 ? year : year + 1}-${monthDay}`;
  const shift = ((day - weekday(date) + 7) % 7);
  return addDays(date, shift > 3 ? shift - 7 : shift);
}

function countryClubs(game, code) {
  return Object.values(game.leagues)
    .filter((league) => league.country === code)
    .sort((a, b) => a.tier - b.tier)
    .flatMap((league) => [...league.clubIds].sort((x, y) => game.clubs[y].level - game.clubs[x].level));
}

function knockoutSchedule(clubCount, anchors, year, day) {
  const rounds = Math.ceil(Math.log2(clubCount));
  const picked = anchors.slice(anchors.length - rounds);
  return picked.map((anchor) => seasonDate(year, anchor, day));
}

function createCup(game, rng, { id, name, country, clubs, dates, prize }) {
  const comp = { id, name, kind: 'cup', country, rounds: [], dates, byes: [], winner: null, prize };
  game.competitions[id] = comp;
  const size = 2 ** Math.floor(Math.log2(clubs.length));
  const playing = clubs.length === size ? clubs : clubs.slice(clubs.length - 2 * (clubs.length - size));
  comp.byes = clubs.filter((club) => !playing.includes(club));
  const first = clubs.length === size ? roundName(size) : '1-й раунд';
  scheduleRound(game, comp, first, randomPairs(rng, playing), [dates[0]], playing.length === 2);
}

export function setupDomesticCups(game, rng) {
  const year = game.season.startYear;
  for (const code of Object.keys(CUP_NAMES)) {
    const clubs = countryClubs(game, code);
    const prize = niceAmount(clubRevenue(game.clubs[clubs[0]]) * 0.008);
    createCup(game, rng, { id: `cup_${code}`, name: brandName(`cup_${code}`, CUP_NAMES[code]), country: code, clubs, dates: knockoutSchedule(clubs.length, CUP_ANCHORS, year, 2), prize });
    if (LEAGUE_CUPS[code]) {
      createCup(game, rng, { id: `lcup_${code}`, name: brandName(`lcup_${code}`, LEAGUE_CUPS[code]), country: code, clubs, dates: knockoutSchedule(clubs.length, LEAGUE_CUP_ANCHORS, year, 3), prize: prize / 2 });
    }
  }
  setupSuperCups(game, rng);
}

function setupSuperCups(game, rng) {
  const year = game.season.startYear;
  const last = game.lastSeason;
  for (const [code, size] of Object.entries(SUPER_CUPS)) {
    const clubs = (last.superCups?.[code] || superCupClubs(last, code, size)).filter((id) => id && game.clubs[id]);
    if (clubs.length < 2) continue;
    const comp = { id: `super_${code}`, name: brandName(`super_${code}`, SUPER_NAMES[code]), kind: 'cup', country: code, rounds: [], byes: [], winner: null, prize: 0 };
    game.competitions[comp.id] = comp;
    if (clubs.length === 4) {
      const semi = seasonDate(year, SUPER_SEMIS[code] || '12-18', 3);
      comp.dates = [semi, addDays(semi, 4)];
      scheduleRound(game, comp, 'Півфінал', [[clubs[0], clubs[3]], [clubs[1], clubs[2]]], [semi], true);
    } else {
      comp.dates = [`${year}-08-03`];
      scheduleRound(game, comp, 'Фінал', [[clubs[0], clubs[1]]], comp.dates, true);
    }
  }
}

// Champion against the cup winner (league runner-up when it is the same club);
// four-club formats add the runner-up, the cup finalist and the next clubs.
function superCupClubs(last, code, size) {
  const champion = last.champions[code];
  const cupWinner = last.cupWinners[code];
  const clubs = [champion, cupWinner && cupWinner !== champion ? cupWinner : last.runnersUp[code]];
  if (size === 4) {
    for (const id of [last.runnersUp[code], last.cupRunnersUp?.[code], ...(last.standings[code] || [])]) {
      if (id && !clubs.includes(id) && clubs.length < 4) clubs.push(id);
    }
  }
  return clubs;
}

// Called after every played day: draws the next round when one is complete.
export function progressDomestic(game, comp, rng) {
  if (comp.winner) return;
  const winners = finishRound(game, comp, rng);
  if (!winners) return;
  if (winners.length === 1 && comp.byes.length === 0) {
    finishCup(game, comp, winners[0]);
    return;
  }
  const next = [...winners, ...comp.byes];
  comp.byes = [];
  const index = comp.rounds.length;
  const date = comp.dates[Math.min(index, comp.dates.length - 1)];
  scheduleRound(game, comp, roundName(next.length), randomPairs(rng, next), [date], next.length === 2);
}

function payCupPrize(game, club, amount) {
  if (!amount || !club?.finance) return;
  club.finance.balance += amount;
  club.finance.transferBudget += amount * 0.6;
  club.finance.season.prizes += amount;
}

function finishCup(game, comp, winner) {
  comp.winner = winner;
  const final = comp.rounds[comp.rounds.length - 1].ties[0];
  comp.runnerUp = final.a === winner ? final.b : final.a;
  const club = game.clubs[winner];
  payCupPrize(game, club, comp.prize);
  payCupPrize(game, game.clubs[comp.runnerUp], comp.prize * 0.4);
  if (winner === game.userClubId || comp.country === game.clubs[game.userClubId].country) {
    addMessage(game, { type: 'season', title: comp.name, text: `Переможець — ${club.name}!` });
  }
}
