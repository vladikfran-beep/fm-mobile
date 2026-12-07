// National team objects. They live in game.nationalTeams (saved) and are
// also attached to game.clubs as non-enumerable entries, so the match engine
// and the UI can look them up like clubs while every "all clubs" loop (and
// the save) ignores them.
import { NATIONS } from '../../data/nations.js';
import { UEFA, WORLD, COLORS } from './data.js';
import { overall } from '../players.js';
import { generateFirstTeam } from '../world/generate.js';
import { initPlayer } from '../season/init.js';
import { createRng } from '../rng.js';
import { bestFormation } from '../engine/lineup.js';

const SQUAD = { GK: 3, DEF: 8, MID: 7, ATT: 5 };
const GROUP_OF = { GK: 'GK', CB: 'DEF', RB: 'DEF', LB: 'DEF', DM: 'MID', CM: 'MID', AM: 'MID', RW: 'ATT', LW: 'ATT', ST: 'ATT' };
const POOL_MIN = 26;

export const ntId = (nat) => `NT_${nat}`;

function syncNationalSquad(game, team, pools = null) {
  if (!game.players) return;
  const alive = (id) => {
    const p = game.players[id];
    return Boolean(p && p.nat === team.nat && (p.clubId || p.nationalPool));
  };
  if (team.picks) team.picks = team.picks.filter(alive);
  if (!team.playerIds?.length) return;
  const prevLen = team.playerIds.length;
  team.playerIds = team.playerIds.filter(alive);
  if (team.playerIds.length < prevLen) {
    team.lineup = null;
    if (team.playerIds.length < 16) team.playerIds = autoSquad(game, team.nat, pools);
  }
}

export function attachNations(game) {
  for (const team of Object.values(game.nationalTeams || {})) {
    Object.defineProperty(game.clubs, team.id, { value: team, enumerable: false, configurable: true, writable: true });
    syncNationalSquad(game, team);
  }
}

export function attachNations(game) {
  for (const team of Object.values(game.nationalTeams || {})) {
    Object.defineProperty(game.clubs, team.id, { value: team, enumerable: false, configurable: true, writable: true });
  }
}

function newTeam(nat) {
  return {
    id: ntId(nat), nat, national: true, name: NATIONS[nat]?.name || nat, short: nat,
    colors: COLORS[nat] || ['#1F2530', '#FFFFFF'], level: 60,
    tactics: { formation: '4-3-3', mentality: 3, pressing: 3, tempo: 3, width: 3 },
    playerIds: [], recent: [], played: 0, familiarity: 80, lineup: null, window: null, picks: null,
  };
}

// All national teams of the game, with squad fillers for small nations.
export function ensureNationalTeams(game) {
  if (game.nationalTeams) { attachNations(game); return; }
  game.nationalTeams = {};
  for (const nat of [...UEFA, ...Object.keys(WORLD)]) game.nationalTeams[ntId(nat)] = newTeam(nat);
  refreshFillers(game);
  attachNations(game);
  updateLevels(game);
}

// One pass over all players: strength (best 16) of every national team.
export function updateLevels(game) {
  const ratings = {};
  for (const p of Object.values(game.players)) if (p.clubId || p.nationalPool) (ratings[p.nat] = ratings[p.nat] || []).push(overall(p));
  for (const team of Object.values(game.nationalTeams)) {
    const top = (ratings[team.nat] || []).sort((a, b) => b - a).slice(0, 16);
    team.level = top.length ? Math.round(top.reduce((s, v) => s + v, 0) / top.length) : 55;
  }
}

function playersOf(game, nat) {
  return Object.values(game.players).filter((p) => p.nat === nat && (p.clubId || p.nationalPool));
}

// Small nations get generated players (without a club) to field a squad.
export function refreshFillers(game) {
  const year = game.season.startYear;
  for (const p of Object.values(game.players)) if (p.nationalPool) delete game.players[p.id];
  const counts = {};
  for (const p of Object.values(game.players)) if (p.clubId) counts[p.nat] = (counts[p.nat] || 0) + 1;
  for (const team of Object.values(game.nationalTeams)) {
    const missing = POOL_MIN - (counts[team.nat] || 0);
    if (missing <= 0) continue;
    const rng = createRng(`${game.careerId}-fillers-${team.nat}-${year}`);
    const real = playersOf(game, team.nat).map(overall).sort((a, b) => b - a).slice(0, 11);
    const level = WORLD[team.nat] ?? Math.max(45, Math.round((real.reduce((s, v) => s + v, 0) / Math.max(1, real.length) || 58) - 4));
    const ctx = { country: { id: team.nat, domestic: { 1: 1 } }, foreign: [], tier: 1, level, startYear: year };
    for (const data of generateFirstTeam(rng, ctx).slice(0, missing)) {
      const id = `p${game.nextPlayerId}`;
      game.nextPlayerId += 1;
     game.players[id] = { id, ...data, nat: team.nat, clubId: null, contract: null, nationalPool: true };
      initPlayer(game.players[id]);
    }
  }
  for (const team of Object.values(game.nationalTeams)) syncNationalSquad(game, team);
}


export function teamLevel(game, nat) {
  const top = playersOf(game, nat).map(overall).sort((a, b) => b - a).slice(0, 16);
  return top.length ? Math.round(top.reduce((s, v) => s + v, 0) / top.length) : 55;
}

// Players of every nation, best first (one pass; reuse for a batch of call-ups).
export function nationPools(game) {
  const pools = {};
  for (const p of Object.values(game.players)) {
    if (p.clubId || p.nationalPool) (pools[p.nat] = pools[p.nat] || []).push([p, overall(p)]);
  }
  for (const list of Object.values(pools)) list.sort((a, b) => b[1] - a[1]);
  return pools;
}

// Assistant's call-up: 23 players balanced by position, fit ones first.
export function autoSquad(game, nat, pools = null) {
  const ranked = pools ? pools[nat] || [] : playersOf(game, nat).map((p) => [p, overall(p)]).sort((a, b) => b[1] - a[1]);
  const pool = ranked.map(([p]) => p).filter((p) => !p.injury);
  const picked = [];
  for (const [group, count] of Object.entries(SQUAD)) picked.push(...pool.filter((p) => GROUP_OF[p.pos] === group).slice(0, count));
  for (const p of pool) if (picked.length < 23 && !picked.includes(p)) picked.push(p);
  return picked.map((p) => p.id);
}

// Before each window: squads are called up (the user's picks stay if fit).
export function callUp(game, team, windowId, pools = null) {
// Було
function syncNationalSquad(game, team, pools = null) {
  if (!game.players) return;
  const alive = (id) => {
    const p = game.players[id];
    return Boolean(p && p.nat === team.nat && (p.clubId || p.nationalPool));
  };
  if (team.picks) team.picks = team.picks.filter(alive);
  if (!team.playerIds?.length) return;
  const prevLen = team.playerIds.length;
  team.playerIds = team.playerIds.filter(alive);
  if (team.playerIds.length < prevLen) {
    team.lineup = null;
    if (team.playerIds.length < 16) team.playerIds = autoSquad(game, team.nat, pools);
  }
}

// Стало
function syncNationalSquad(game, team, pools = null) {
  if (!game.players) return;
  const alive = (id) => {
    const p = game.players[id];
    return Boolean(p && p.nat === team.nat && (p.clubId || p.nationalPool));
  };
  if (team.picks) team.picks = team.picks.filter(alive);
  if (team.playerIds?.length) {
    team.playerIds = team.playerIds.filter(alive);
    if (team.playerIds.length < 16) team.playerIds = autoSquad(game, team.nat, pools);
  }
  const inSquad = new Set(team.playerIds || []);
  const ok = (id) => alive(id) && inSquad.has(id);
  if (team.lineup && (!team.lineup.xi?.length || !team.lineup.xi.every(ok) || !(team.lineup.bench || []).every(ok))) {
    team.lineup = null;
  }
}

export function eligiblePlayers(game, nat) {
  return playersOf(game, nat).sort((a, b) => overall(b) - overall(a));
}
