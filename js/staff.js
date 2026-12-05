// Coaching staff. Every club has a head coach (the user is the head coach of
// their club) and eight specialists, all rated in half-stars 1..10.
import { createRng } from './rng.js';
import { randomName } from './world/generate.js';
import { ratingToHalfStars } from './players.js';
import { staffWage } from './economy.js';

export const STAFF_ROLES = [
  { id: 'tactics', label: 'Асистент з тактики', hint: 'Швидше засвоєння тактики, сильніший план на гру' },
  { id: 'fitness', label: 'Тренер з фізпідготовки', hint: 'Швидше відновлення, менше травм' },
  { id: 'attack', label: 'Тренер атаки', hint: 'Ріст атакувальних гравців' },
  { id: 'defense', label: 'Тренер захисту', hint: 'Ріст захисників і опорних' },
  { id: 'gk', label: 'Тренер воротарів', hint: 'Ріст воротарів' },
  { id: 'youth', label: 'Молодіжний тренер', hint: 'Розвиток гравців до 21, якість регенів' },
  { id: 'scout', label: 'Скаут', hint: 'Точніша оцінка потенціалу чужих гравців' },
  { id: 'medic', label: 'Лікар', hint: 'Коротші травми' },
];

const POOL_SIZE = 64;
const POOL_NATIONS = ['ENG', 'ESP', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'BEL', 'UKR', 'BRA', 'ARG', 'SCO', 'TUR', 'CRO', 'SRB'];
const clampStars = (value) => Math.min(10, Math.max(1, value));

export function addStaff(game, rng, { role, stars, nat, clubId, name = null, age = null }) {
  const id = `s${game.nextStaffId}`;
  game.nextStaffId += 1;
  game.staff[id] = { id, name: name || randomName(rng, nat), nat, role, stars, age: age || rng.int(32, 66), clubId };
  return id;
}

export function generateStaff(game) {
  const rng = createRng(`${game.careerId}-staff`);
  game.staff = {};
  game.nextStaffId = 1;
  for (const club of Object.values(game.clubs)) assignClubStaff(game, rng, club);
  game.staffPool = Array.from({ length: POOL_SIZE }, (_, i) => addStaff(game, rng, {
    role: STAFF_ROLES[i % STAFF_ROLES.length].id, stars: rng.int(2, 9), nat: rng.pick(POOL_NATIONS), clubId: null,
  }));
}

// Head coach and one specialist per role, around the club's level.
export function assignClubStaff(game, rng, club) {
  const base = ratingToHalfStars(club.level);
  club.coach = { name: randomName(rng, club.country), stars: clampStars(base + rng.int(-1, 1)) };
  club.staff = {};
  for (const role of STAFF_ROLES) {
    club.staff[role.id] = addStaff(game, rng, { role: role.id, stars: clampStars(base + rng.int(-2, 1)), nat: club.country, clubId: club.id });
  }
}

export function staffStars(game, clubId, role) {
  const id = game.clubs[clubId].staff?.[role];
  return id && game.staff[id] ? game.staff[id].stars : 4;
}

// −0.8 (0.5★) … 0 (2.5★) … +1 (5★)
export const starEffect = (stars) => (stars - 5) / 5;

// Head coach quality in an area: the user's own stars or the AI coach.
function headCoach(game, clubId, attribute) {
  if (clubId === game.userClubId || clubId === game.userNationId) return game.manager.stars[attribute];
  return game.clubs[clubId].coach?.stars ?? 5;
}

export function tacticsQuality(game, clubId) {
  return (headCoach(game, clubId, 'tactics') + staffStars(game, clubId, 'tactics')) / 2;
}

export function trainingQuality(game, clubId, role) {
  return (headCoach(game, clubId, 'training') + staffStars(game, clubId, role)) / 2;
}

export function youthQuality(game, clubId) {
  return (headCoach(game, clubId, 'youth') + staffStars(game, clubId, 'youth')) / 2;
}

export function motivationQuality(game, clubId) {
  return headCoach(game, clubId, 'motivation');
}

// Swap a club's specialist with one from the free pool.
export function hireStaff(game, clubId, staffId) {
  const candidate = game.staff[staffId];
  const club = game.clubs[clubId];
  const currentId = club.staff[candidate.role];
  game.staffPool = game.staffPool.filter((id) => id !== staffId);
  if (currentId) {
    game.staff[currentId].clubId = null;
    game.staffPool.push(currentId);
  }
  candidate.clubId = clubId;
  candidate.wage = staffWage(candidate.stars, club.wageScale || 1);
  club.staff[candidate.role] = staffId;
}
