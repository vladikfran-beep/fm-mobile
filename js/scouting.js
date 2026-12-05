// Scouting network: the chief scout works one region at a time. Players of
// that region's nationalities get exact potential estimates, and every
// month the scout reports youngsters who can join the academy for a fee.
import { generateProspect } from './world/generate.js';
import { ratingToHalfStars, overall } from './players.js';
import { staffStars, starEffect } from './staff.js';
import { playerValue, niceAmount } from './economy.js';
import { signNew } from './season/squads.js';
import { addMessage } from './inbox.js';
import { addDays } from './season/dates.js';
import { createRng } from './rng.js';

export const REGIONS = {
  uk: { label: 'Британія та Ірландія', nations: ['ENG', 'SCO', 'WAL', 'IRL', 'NIR'] },
  west: { label: 'Західна Європа', nations: ['ESP', 'ITA', 'GER', 'AUT', 'SUI', 'FRA', 'POR', 'NED', 'BEL'] },
  nordic: { label: 'Скандинавія', nations: ['DEN', 'SWE', 'NOR', 'ISL', 'FRO'] },
  east: { label: 'Східна Європа й Балкани', nations: ['UKR', 'POL', 'CRO', 'SRB', 'CZE', 'HUN', 'ROU', 'SVN', 'BIH', 'MNE', 'GRE', 'TUR', 'CYP', 'KAZ'] },
  samerica: { label: 'Південна Америка', nations: ['BRA', 'ARG', 'URU', 'COL', 'ECU'] },
  africa: { label: 'Африка', nations: ['NGA', 'GHA', 'SEN', 'MLI', 'CMR', 'MAR', 'ALG', 'BFA', 'COD', 'RSA', 'EGY', 'GUI', 'ANG', 'ZAM'] },
  world: { label: 'Азія й Північна Америка', nations: ['USA', 'CAN', 'JPN', 'KSA', 'PAN'] },
};
const MAX_FINDS = 8;
const FIND_DAYS = 60;

export function scouting(game) {
  game.scouting = game.scouting || { region: null, known: [], finds: [], lastReport: null };
  return game.scouting;
}

export function setRegion(game, region) {
  const s = scouting(game);
  s.region = region;
  s.since = game.date;
}

// A region becomes "known" after a month of work.
export function knownNation(game, nat) {
  const s = game.scouting;
  return Boolean(s && s.known.some((region) => REGIONS[region].nations.includes(nat)));
}

// Monthly: report new youngsters from the region.
export function scoutWeek(game) {
  const s = game.scouting;
  if (!s?.region) return;
  s.finds = s.finds.filter((find) => find.until >= game.date);
  if (!s.known.includes(s.region) && Date.parse(game.date) - Date.parse(s.since) >= 28 * 86400000) s.known.push(s.region);
  if (s.lastReport && Date.parse(game.date) - Date.parse(s.lastReport) < 28 * 86400000) return;
  s.lastReport = game.date;
  const club = game.clubs[game.userClubId];
  const quality = starEffect(staffStars(game, club.id, 'scout'));
  const rng = createRng(`${game.careerId}-scout-${game.date}`);
  const count = 1 + (rng.chance(0.4 + quality * 0.3) ? 1 : 0);
  const year = game.season.startYear;
  for (let i = 0; i < count && s.finds.length < MAX_FINDS; i += 1) {
    const nat = rng.pick(REGIONS[s.region].nations);
    const data = generateProspect(rng, { nat, level: club.level + Math.round(quality * 4), startYear: year });
    const fee = niceAmount(Math.max(50000, playerValue(data, year) * 0.6));
    s.finds.push({ ...data, key: `${game.date}-${i}`, fee, until: addDays(game.date, FIND_DAYS), stars: ratingToHalfStars(data.pot) });
  }
  addMessage(game, { type: 'news', title: `Звіт скаута: ${REGIONS[s.region].label}`, text: `Знайдено молодих гравців: ${count}. Їх можна підписати в академію.`, data: { route: '/market/scout' } });
}

export function signFind(game, key) {
  const s = scouting(game);
  const find = s.finds.find((item) => item.key === key);
  const club = game.clubs[game.userClubId];
  if (!find) return { status: 'gone' };
  if (find.fee > club.finance.transferBudget) return { status: 'budget' };
  s.finds = s.finds.filter((item) => item !== find);
  const { key: _key, fee, until, stars, ...data } = find;
  club.finance.balance -= fee;
  club.finance.transferBudget -= fee;
  club.finance.season.transfersIn += fee;
  const player = signNew(game, createRng(`${game.careerId}-find-${key}`), club, data, game.season.startYear, 3);
  return { status: 'signed', player };
}

// Best young talents of the region at other clubs (for the scout screen).
export function regionTalents(game, region, limit = 10) {
  const nations = new Set(REGIONS[region].nations);
  const year = game.season.startYear;
  return Object.values(game.players)
    .filter((p) => p.clubId && p.clubId !== game.userClubId && nations.has(p.nat) && year - p.born <= 21)
    .sort((a, b) => b.pot - a.pot || overall(b) - overall(a)).slice(0, limit);
}
