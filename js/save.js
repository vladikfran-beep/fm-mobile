// Save system: IndexedDB, 3 slots, versioned schema with migrations,
// export/import to a JSON file.
//
// SCHEMA_VERSION describes the shape of the `game` object. Every change to
// that shape must bump SCHEMA_VERSION and add a step to MIGRATIONS.
// DB_VERSION describes the IndexedDB stores themselves and changes rarely.
//
// Game schema v20 (league and cup names are the official ones, data/brands.js;
// players[*].loan.start { date, ovr, apps, goals, assists, ratingSum }):
// {
//   careerId: string, createdAt: number,
//   mode: 'free' | 'scratch',
//   manager: { name, archetype, stars: { tactics, training, motivation, youth, negotiation }, reputation },
//   season: { startYear },
//   userClubId: string,                       // e.g. "ENG_ARS"
//   leagues: { [leagueId]: { id, country, name, tier, clubIds } },
//   clubs: { [clubId]: { id, short, name, colors: [bg, text], stadium, level, leagueId, country, playerIds } },
//   players: { [playerId]: { id, name, nat, pos, born, attrs: [6], pot, con, inj, youth, clubId,
//              form, condition, morale, injury, susp, yc, last5, stats } },
//   nextPlayerId: number,
//   clubs[*] also: tactics { formation, mentality, pressing, tempo, width }, familiarity, recent, played, lineup,
//              training { focus, intensity }, coach { name, stars }, staff { role: staffId }
//   staff: { [staffId]: { id, name, nat, role, stars, age, clubId } }, staffPool: [staffId], nextStaffId,
//   nextWeekly: date of the next weekly update (training, morale, familiarity, finances, AI market)
//   players[*] also: contract { wage, until }, clause, loan { from, until }, listed, lastPlayed, prog
//   clubs[*] also: wageScale, finance { balance, transferBudget, wageBudget, revenue, season, lastWeek }
//   leagues[*] also: wageScale; staff[*] also: wage
//   freeAgents: [playerId], negotiations: { [playerId]: deal }, inbox: [message], nextMessageId
//   date: 'YYYY-MM-DD',
//   season: { startYear, fixtures: [{ id, comp, round, date, home, away, result }], days, dayList, byComp, finished },
//   lastMatch: match summary of the user's last match, lastDay: date of the last played day
//   v6: clubs[*].background (European-only clubs, leagueId null), clubs[user].autoPick; fixtures[*] also neutral, pens [h, a],
//   tie { round, index, leg, legs }, counted; competitions: { [id]: { id, name, kind 'cup'|'europe', country,
//   rounds: [{ name, ties: [{ a, b, fixtures, winner }] }], byes, dates, prize, winner, runnerUp, clubs, stage, top8 } },
//   associations: { [code]: { code, name, iso, history: [season coefficients], points, entrants, divisor } },
//   lastSeason: { champions, runnersUp, cupWinners, cupRunnersUp, europe { ucl, uel, uecl }, standings, superCups? }
//   v7: clubs[*].squadAvg; competitions kind 'playoff' { leagueId, upperId, seeds, upperSeeds, promoted, relegated };
//   review: { year, clubId, leagueId, position, points, expected, trophies, promoted, relegated, score, sacked,
//   verdict, repDelta, offers: [clubId], newClubId }; history: [{ year, clubId, leagueId, position, points,
//   trophies, promoted, relegated }]; manager.trophies: [{ year, name, clubId }]; retiredLast, leftLast: [name]
//   v8: records: { leagues: { [leagueId]: [{ year, champion, runnerUp, points, awards { mvp, young, scorer } }] },
//   honours: { [clubId]: [[year, name]] } }; players[*].history: [[year, clubId, apps, goals, assists, rating×100]];
//   players[*].stats also lgApps, lgGoals, lgAssists (league matches only); review.awards
//   v9: records.world: [{ year, ballon: [top 30], kopa, yashin, muller, cruyff, club, shoe, goldenBoy, bestPlayer,
//   bestGk, bestCoach, ukraine }]; players[*].awards: [[year, name]]; worldAwards: cache of the finished season
//   v10: players[*].stats.split: { league|cup|europe: [apps, mins, goals, assists, ratingSum] }; contractReminder: year
//   v11: players[*].seasonOvr (overall at season start), focus (attribute index | null), alt: [learned positions],
//   retrain: { pos, pct } | null; clubs[*].youthChance 0..2; youthIntake: { year, candidates: [player data + report], signed, closed }
//   v12: players[*].talk { kind, date } | null, promise { kind, until, ... } | null, talkedAt; press { fixtureId, tone, settled };
//   midJob: year of the last mid-season offer; history rows may have `left` (date of a mid-season move)
//   v13: clubs[*].ground { capacity, basePrice, priceLevel, build, last }, facilities { training, academy, base, build },
//   sponsor { kind, name, perSeason, until, bonus, auto }; finance.season.tv/sponsor/gate/upkeep/building
//   v14: scouting { region, since, known: [regions], finds: [player data + key, fee, until, stars], lastReport };
//   transferLog: [{ date, playerId, name, from, to, fee, loan }]; deadlineWarn/deadlineDone: dates;
//   players[*].loan.option (fee to buy), players[*].sellOn { clubId, pct }
//   v15: clubs[*].captain, setPieces { pen, fk }; lastMatch.stats.* box/outside/big/corners/fouls/offsides/saves/passPct
//   v16: nationalTeams { NT_XXX: { nat, name, level, tactics, playerIds, picks, window, recent, … } } (also attached to
//   game.clubs as non-enumerable entries); intl { comps, nl, history }; userNationId; players[*].caps, intGoals,
//   nationalPool (generated squad fillers without a club)
//   v17: clubs[*].prestige, prestigeApplied, prevLevel; finance.season.euro; manager.prevReputation;
//   review.euro { name, ko, roundsWon, won }, euroRep, merit, prizes, euroPrizes
//   v18: clubs[*].coef { live, history: [up to 5 finished seasons] } — UEFA club coefficient points
// }
// Stars are half-stars 1..10. Migrations live in migrations.js.

import { MIGRATIONS } from './migrations.js';

export const SCHEMA_VERSION = 20;
export const SLOT_COUNT = 3;

const APP_ID = 'fm-mobile';
const DB_NAME = 'fm-mobile';
const DB_VERSION = 1;
const META = 'slotMeta';
const GAMES = 'slotGames';
const SETTINGS = 'settings';
const LAST_SLOT_KEY = 'lastSlot';

let dbPromise = null;

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'slot' });
        if (!db.objectStoreNames.contains(GAMES)) db.createObjectStore(GAMES, { keyPath: 'slot' });
        if (!db.objectStoreNames.contains(SETTINGS)) db.createObjectStore(SETTINGS);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
}

// Runs `action(tx)` inside one transaction and resolves when it commits.
async function transact(storeNames, mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeNames, mode);
    const request = action(tx);
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Збереження скасовано'));
  });
}

export function getSetting(key) {
  return transact([SETTINGS], 'readonly', (tx) => tx.objectStore(SETTINGS).get(key));
}

export function setSetting(key, value) {
  return transact([SETTINGS], 'readwrite', (tx) => tx.objectStore(SETTINGS).put(value, key));
}

export function getLastSlot() {
  return getSetting(LAST_SLOT_KEY);
}

export async function listSlots() {
  const records = await transact([META], 'readonly', (tx) => tx.objectStore(META).getAll());
  const bySlot = new Map(records.map((record) => [record.slot, record.meta]));
  return Array.from({ length: SLOT_COUNT }, (_, index) => bySlot.get(index + 1) || null);
}

function readMeta(slot) {
  return transact([META], 'readonly', (tx) => tx.objectStore(META).get(slot));
}

// Saves are stored as gzip-compressed JSON (5–7× smaller) where the browser
// supports CompressionStream; plain-object saves of older versions still load.
const roundNumbers = (key, value) => (typeof value === 'number' && !Number.isInteger(value) ? Math.round(value * 1000) / 1000 : value);

export async function packGame(game) {
  const json = JSON.stringify(game, roundNumbers);
  if (typeof CompressionStream === 'undefined') return { json };
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
  return { gz: await new Response(stream).arrayBuffer() };
}

export async function unpackGame(record) {
  if (record.game) return record.game;
  if (record.json) return JSON.parse(record.json);
  const stream = new Blob([record.gz]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}

async function readRecord(slot) {
  let metaRequest;
  let gameRequest;
  await transact([META, GAMES], 'readonly', (tx) => {
    metaRequest = tx.objectStore(META).get(slot);
    gameRequest = tx.objectStore(GAMES).get(slot);
  });
  const metaRecord = metaRequest.result;
  const gameRecord = gameRequest.result;
  if (!metaRecord || !gameRecord) return null;
  return { slot, schemaVersion: metaRecord.schemaVersion, meta: metaRecord.meta, game: await unpackGame(gameRecord) };
}

async function writeRecord({ slot, meta, game }) {
  const packed = await packGame(game);
  return transact([META, GAMES], 'readwrite', (tx) => {
    tx.objectStore(META).put({ slot, schemaVersion: SCHEMA_VERSION, meta });
    tx.objectStore(GAMES).put({ slot, ...packed });
  });
}

function migrate(record) {
  let { schemaVersion, game } = record;
  if (schemaVersion > SCHEMA_VERSION) {
    throw new Error('Сейв зроблено новішою версією гри. Онови гру.');
  }
  while (schemaVersion < SCHEMA_VERSION) {
    const step = MIGRATIONS[schemaVersion];
    if (!step) throw new Error(`Немає міграції сейву з версії ${schemaVersion}`);
    game = step(game);
    schemaVersion += 1;
  }
  return { ...record, schemaVersion, game };
}

function buildMeta(game, lastBackupAt) {
  const club = game.clubs[game.userClubId];
  return {
    careerId: game.careerId,
    managerName: game.manager.name,
    clubName: club.name,
    clubShort: club.short,
    clubColors: club.colors,
    seasonStartYear: game.season.startYear,
    savedAt: Date.now(),
    lastBackupAt,
  };
}

export async function loadSlot(slot) {
  const record = await readRecord(slot);
  if (!record) throw new Error(`Слот ${slot} порожній`);
  const migrated = migrate(record);
  if (migrated.schemaVersion !== record.schemaVersion) {
    await writeRecord({ slot, meta: buildMeta(migrated.game, record.meta.lastBackupAt), game: migrated.game });
  }
  await setSetting(LAST_SLOT_KEY, slot);
  return migrated.game;
}

export async function saveSlot(slot, game) {
  const previous = await readMeta(slot);
  const sameCareer = previous && previous.meta.careerId === game.careerId;
  const lastBackupAt = sameCareer ? previous.meta.lastBackupAt : null;
  await writeRecord({ slot, meta: buildMeta(game, lastBackupAt), game });
  await setSetting(LAST_SLOT_KEY, slot);
}

export async function deleteSlot(slot) {
  await transact([META, GAMES], 'readwrite', (tx) => {
    tx.objectStore(META).delete(slot);
    tx.objectStore(GAMES).delete(slot);
  });
  if ((await getLastSlot()) === slot) {
    await transact([SETTINGS], 'readwrite', (tx) => tx.objectStore(SETTINGS).delete(LAST_SLOT_KEY));
  }
}

// Step 1 of export: read the slot and build the file (async, no user gesture needed).
export async function prepareExport(slot) {
  const record = await readRecord(slot);
  if (!record) throw new Error(`Слот ${slot} порожній`);
  const { schemaVersion, meta, game } = migrate(record);
  const payload = { app: APP_ID, exportedAt: new Date().toISOString(), schemaVersion, meta, game };
  const stamp = new Date().toISOString().slice(0, 10);
  return new File([JSON.stringify(payload, roundNumbers)], `fm-mobile-slot${slot}-${stamp}.json`, { type: 'application/json' });
}

// Step 2 of export: must be called directly from a tap, because iOS only
// opens the share sheet during a user gesture.
export async function deliverExport(slot, file) {
  const outcome = await shareOrDownload(file);
  if (outcome !== 'cancelled') await markBackup(slot);
  return outcome;
}

async function shareOrDownload(file) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
}

async function markBackup(slot) {
  const record = await readMeta(slot);
  if (!record) return;
  record.meta.lastBackupAt = Date.now();
  await transact([META], 'readwrite', (tx) => tx.objectStore(META).put(record));
}

export async function importToSlot(slot, file) {
  let payload;
  try {
    payload = JSON.parse(await file.text());
  } catch {
    throw new Error('Це не файл сейву');
  }
  if (!payload || payload.app !== APP_ID || !payload.game || !payload.schemaVersion) {
    throw new Error('Це не файл сейву FM Mobile');
  }
  const { game } = migrate({ slot, schemaVersion: payload.schemaVersion, game: payload.game });
  await writeRecord({ slot, meta: buildMeta(game, Date.now()), game });
}

export function requestPersistentStorage() {
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => false);
  }
}
