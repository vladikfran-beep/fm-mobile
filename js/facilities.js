// The user's club as a business: training ground and academy upgrades,
// sponsor deals, and the weekly split of revenue (TV + sponsor; tickets
// come per home match in stadium.js).
import { niceAmount, wageBill } from './economy.js';
import { addMessage } from './inbox.js';
import { stadiumWeek } from './stadium.js';
import { addDays } from './season/dates.js';
import { createRng } from './rng.js';
import { GATE_SHARE } from './stadium.js';

export const FACILITIES = {
  training: { label: 'Тренувальна база', weeks: 12, hint: 'Швидший ріст усіх гравців (+6% за рівень)' },
  academy: { label: 'Академія', weeks: 16, hint: 'Кращі кандидати в день набору й ріст молоді' },
};
const TV_SHARE = 1 - GATE_SHARE - 0.25;
const SPONSOR_SHARE = 0.25;
const UPKEEP_PER_LEVEL = 0.005;

// Starting level follows the club's level (1..5).
export function initialFacility(club) {
  return Math.max(1, Math.min(5, Math.round((club.level - 52) / 8)));
}

export function facilities(club) {
  if (!club.facilities) {
    const level = initialFacility(club);
    club.facilities = { training: level, academy: level, base: level, build: null };
  }
  return club.facilities;
}

// Growth multiplier relative to where the club started, so AI clubs (never
// upgrading) keep the balance of the world.
export function facilityBoost(club, kind) {
  if (!club.facilities) return 1;
  return 1 + (club.facilities[kind] - club.facilities.base) * 0.06;
}

export function upgradeCost(club, kind) {
  return niceAmount(club.finance.revenue * 0.04 * (facilities(club)[kind] + 1));
}

export function startUpgrade(game, club, kind) {
  const f = facilities(club);
  const cost = upgradeCost(club, kind);
  if (f.build || f[kind] >= 5 || club.finance.balance < cost) return false;
  club.finance.balance -= cost;
  club.finance.season.building = (club.finance.season.building || 0) + cost;
  f.build = { kind, done: addDays(game.date, FACILITIES[kind].weeks * 7) };
  return true;
}

// --- Sponsors -----------------------------------------------------------

const BRANDS = ['Vektor Bank', 'Aurora Air', 'Polar Energy', 'Meridian Telecom', 'Atlas Logistics', 'Kraft Mobile', 'Nordis Motors', 'Sola Foods', 'Orbit Games', 'Lumen Tech'];

export function sponsorOffers(game, club) {
  const base = club.finance.revenue * SPONSOR_SHARE;
  const rng = createRng(`${game.careerId}-sponsor-${game.season.startYear}-${club.id}`);
  const names = [...BRANDS].sort(() => rng.next() - 0.5);
  const year = game.season.startYear;
  return [
    { kind: 'fixed', name: names[0], perSeason: niceAmount(base), until: year, bonus: 0, text: 'Фіксована сума на сезон.' },
    { kind: 'bonus', name: names[1], perSeason: niceAmount(base * 0.8), until: year, bonus: niceAmount(base * 0.5), text: 'Менше гарантовано, але бонус, якщо фінішуєш не нижче очікуваного місця (+10% за кожен трофей).' },
    { kind: 'long', name: names[2], perSeason: niceAmount(base * 1.05), until: year + 2, bonus: 0, text: 'Три сезони з фіксованою сумою (+5%).' },
  ];
}

export function signSponsor(game, club, offer) {
  club.sponsor = { ...offer, signed: game.season.startYear };
}

export function activeSponsor(game, club) {
  const s = club.sponsor;
  return s && s.until >= game.season.startYear ? s : null;
}

// Weekly money of the user's club: TV + sponsor in, wages + upkeep out
// (AI clubs get the flat revenue in economy.js).
export function userFinances(game) {
  const club = game.clubs[game.userClubId];
  if (!club.finance) return;
  const { income, costs, done } = userWeek(game, club);
  const wages = wageBill(game, club);
  club.finance.balance += income - wages - costs;
  club.finance.season.income += income;
  club.finance.season.wages += wages;
  club.finance.lastWeek = { income, wages, costs };
  if (done) addMessage(game, { type: 'news', title: `${FACILITIES[done].label}: рівень ${club.facilities[done]}`, text: 'Будівництво завершено.', data: { route: '/finance' } });
  const seats = stadiumWeek(game, club);
  if (seats) addMessage(game, { type: 'news', title: 'Нові трибуни відкрито', text: `Стадіон став більшим на ${seats.toLocaleString('uk-UA')} місць.`, data: { route: '/finance' } });
}

function userWeek(game, club) {
  if (!activeSponsor(game, club)) signSponsor(game, club, { ...sponsorOffers(game, club)[0], auto: true });
  const f = facilities(club);
  const tv = (club.finance.revenue * TV_SHARE) / 52;
  const sponsor = activeSponsor(game, club).perSeason / 52;
  const upkeep = ((f.training + f.academy - 2 * f.base) * UPKEEP_PER_LEVEL * club.finance.revenue) / 52;
  const season = club.finance.season;
  season.tv = (season.tv || 0) + tv;
  season.sponsor = (season.sponsor || 0) + sponsor;
  season.upkeep = (season.upkeep || 0) + upkeep;
  const done = f.build && game.date >= f.build.done ? f.build.kind : null;
  if (done) { f[done] += 1; f.build = null; }
  return { income: tv + sponsor, costs: upkeep, done };
}

// End of season: bonus sponsors pay for meeting the target.
export function sponsorBonus(game, club, review) {
  const s = activeSponsor(game, club);
  if (!s || s.kind !== 'bonus' || review.clubId !== club.id) return 0;
  const met = review.position <= review.expected;
  const amount = (met ? s.bonus : 0) + s.perSeason * 0.1 * review.trophies.length;
  club.finance.balance += amount;
  return amount;
}
