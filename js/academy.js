// Youth intake day (mid-March): the academy presents its prospects with a
// scout report; the user signs up to three of them, the rest leave.
// AI clubs keep the automatic off-season intake.
import { generateYouth } from './world/generate.js';
import { squadContext } from './world/build.js';
import { youthQuality, starEffect } from './staff.js';
import { overall, ratingToHalfStars, attributeNames } from './players.js';
import { signNew } from './season/squads.js';
import { addMessage } from './inbox.js';
import { createRng } from './rng.js';
import { facilities } from './facilities.js';

export const INTAKE_DAY = '03-15';
export const MAX_SIGNINGS = 3;

export function intakeDate(game) {
  return `${game.season.startYear + 1}-${INTAKE_DAY}`;
}

export function youthIntakeDay(game) {
  const year = game.season.startYear;
  if (game.youthIntake?.year === year || game.date < intakeDate(game)) return;
  const club = game.clubs[game.userClubId];
  const rng = createRng(`${game.careerId}-intake-${year}`);
  const quality = starEffect(youthQuality(game, club.id));
  const extra = facilities(club).academy - facilities(club).base;
  const ctx = { ...squadContext(game, club, year), level: club.level - 3 + Math.round(quality * 4 + extra * 1.5), compact: false };
  const count = 4 + Math.round(Math.max(0, quality) * 3) + (extra > 0 ? 1 : 0);
  const pool = [];
  while (pool.length < count) pool.push(...generateYouth(rng, ctx));
  const candidates = pool.slice(0, count).map((data, key) => ({ ...data, key, report: scoutReport(rng, data, quality, club) }));
  game.youthIntake = { year, candidates, signed: 0, closed: false };
  addMessage(game, {
    type: 'academy', title: 'День академії',
    text: `Академія представила ${count} перспективних гравців. Можна підписати до ${MAX_SIGNINGS}, інші підуть.`,
    data: { route: '/academy' },
  });
}

// The better the youth coaches, the narrower the potential range.
function scoutReport(rng, data, quality, club) {
  const real = ratingToHalfStars(data.pot);
  const spread = quality >= 0.5 ? 0 : quality >= 0 ? 1 : 2;
  const low = Math.max(1, real - rng.int(0, spread));
  const high = Math.min(10, real + rng.int(0, spread));
  const best = data.attrs.indexOf(Math.max(...data.attrs));
  const names = attributeNames(data);
  const ceiling = data.pot - club.level;
  const outlook = ceiling >= 3 ? 'Може стати лідером команди' : ceiling >= -3 ? 'Може пробитися в основу' : ceiling >= -10 ? 'Гравець ротації в майбутньому' : 'Навряд чи проб\'ється в основу';
  return { low, high, strength: names[best], outlook };
}

export function activeIntake(game) {
  const intake = game.youthIntake;
  return intake && intake.year === game.season.startYear && !intake.closed ? intake : null;
}

export function signProspect(game, key) {
  const intake = activeIntake(game);
  const index = intake ? intake.candidates.findIndex((c) => c.key === key) : -1;
  if (index < 0 || intake.signed >= MAX_SIGNINGS) return null;
  const [candidate] = intake.candidates.splice(index, 1);
  const { report, key: _key, ...data } = candidate;
  const club = game.clubs[game.userClubId];
  const player = signNew(game, createRng(`${game.careerId}-sign-${data.name}`), club, { ...data, youth: true }, game.season.startYear + 1, 3);
  intake.signed += 1;
  if (intake.signed >= MAX_SIGNINGS || !intake.candidates.length) closeIntake(game);
  return player;
}

export function closeIntake(game) {
  if (game.youthIntake) {
    game.youthIntake.closed = true;
    game.youthIntake.candidates = [];
  }
}

export function prospectOverall(candidate) {
  return overall(candidate);
}
