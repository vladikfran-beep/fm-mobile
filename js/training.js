// Weekly club life: training growth and decline, tactic familiarity, morale.
import { overall, weightedRating } from './players.js';
import { starEffect, trainingQuality, youthQuality, tacticsQuality, motivationQuality } from './staff.js';

export const TRAINING_FOCUS = [
  { id: 'balanced', label: 'Баланс', weights: null },
  { id: 'attack', label: 'Атака', weights: [1, 3, 2, 3, 0.3, 0.7] },
  { id: 'defense', label: 'Захист', weights: [0.7, 0.3, 1, 0.5, 3, 2.5] },
  { id: 'physical', label: 'Фізика', weights: [3, 0.3, 0.5, 0.7, 1, 3] },
  { id: 'technical', label: 'Техніка', weights: [0.5, 1.5, 3, 3, 0.7, 0.3] },
  { id: 'rest', label: 'Відпочинок', weights: null },
];

export const INTENSITY = [
  { id: 1, label: 'Легка', gain: 0.85, recovery: 1.5, risk: 0.9 },
  { id: 2, label: 'Звичайна', gain: 1, recovery: 0, risk: 1 },
  { id: 3, label: 'Важка', gain: 1.15, recovery: -1.5, risk: 1.15 },
];

const POSITION_WEIGHTS = {
  GK: [1, 1, 0.4, 1, 0.3, 1], CB: [0.6, 0.2, 0.6, 0.3, 2, 1.6], RB: [1.4, 0.3, 1, 0.8, 1.6, 1], LB: [1.4, 0.3, 1, 0.8, 1.6, 1],
  DM: [0.5, 0.4, 1.4, 0.7, 1.8, 1.4], CM: [0.6, 0.8, 2, 1.4, 0.8, 0.8], AM: [0.8, 1.4, 1.8, 1.8, 0.2, 0.5],
  RW: [1.6, 1.2, 1, 1.8, 0.2, 0.5], LW: [1.6, 1.2, 1, 1.8, 0.2, 0.5], ST: [1.2, 2.4, 0.6, 1.2, 0.1, 1],
};
const ATTRIBUTE_POINTS_PER_OVERALL = 4.5;
const COACH_FOR = { GK: 'gk', CB: 'defense', RB: 'defense', LB: 'defense', DM: 'defense', CM: 'attack', AM: 'attack', RW: 'attack', LW: 'attack', ST: 'attack' };

export function trainingSettings(club) {
  return club.training || { focus: 'balanced', intensity: 2 };
}

export function intensityOf(club) {
  return INTENSITY.find((item) => item.id === trainingSettings(club).intensity) || INTENSITY[1];
}

export function weeklyUpdate(game, rng) {
  const year = game.season.startYear;
  for (const club of Object.values(game.clubs)) {
    if (!club.playerIds) continue;
    const settings = trainingSettings(club);
    const intensity = intensityOf(club);
    for (const id of club.playerIds) developPlayer(game, club, game.players[id], { settings, intensity, year, rng });
    const tactics = starEffect(tacticsQuality(game, club.id));
    club.familiarity = Math.min(100, (club.familiarity ?? 70) + 4 + tactics * 3);
    updateMorale(game, club);
  }
}

function developPlayer(game, club, player, { settings, intensity, year, rng }) {
  const age = year - player.born;
  const ovr = overall(player);
  // Gains are in overall points; one attribute point is worth ~0.22 overall.
  let gain = 0;
  if (age <= 21) gain = Math.max(0, player.pot - ovr) * 0.01;
  else if (age <= 23) gain = Math.max(0, player.pot - ovr) * 0.008;
  else if (age <= 28) gain = Math.max(0, player.pot - ovr) * 0.004;
  else if (age >= 31) gain = -(age - 30) * 0.02;
  if (gain > 0) {
    if (settings.focus === 'rest') gain = 0;
    const coach = trainingQuality(game, club.id, COACH_FOR[player.pos]);
    const youth = age <= 21 ? 1 + starEffect(youthQuality(game, club.id)) * 0.3 : 1;
    const minutesShare = Math.min(1, (player.stats.mins || 0) / Math.max(90, (club.played || 0) * 90));
    gain *= (1 + starEffect(coach) * 0.35) * youth * (0.8 + 0.5 * minutesShare) * intensity.gain;
  }
  player.prog = (player.prog || 0) + gain * ATTRIBUTE_POINTS_PER_OVERALL;
  while (player.prog >= 1) {
    player.prog -= 1;
    if (overall(player) >= player.pot) { player.prog = 0; break; }
    improve(player, settings, rng);
  }
  while (player.prog <= -1) {
    player.prog += 1;
    decline(player, rng);
  }
}

function improve(player, settings, rng) {
  const focus = TRAINING_FOCUS.find((item) => item.id === settings.focus);
  const base = POSITION_WEIGHTS[player.pos];
  const weights = base.map((weight, index) => (player.attrs[index] >= 99 ? 0 : weight * (focus && focus.weights ? focus.weights[index] : 1)));
  const entries = weights.map((weight, i) => [i, weight]).filter(([, w]) => w > 0);
  if (!entries.length) return;
  const index = rng.weighted(entries);
  player.attrs[index] = Math.min(99, player.attrs[index] + 1);
}

// Age hits pace and physique first.
function decline(player, rng) {
  const index = rng.chance(0.65) ? rng.pick([0, 5]) : rng.int(0, 5);
  player.attrs[index] = Math.max(20, player.attrs[index] - 1);
}

// Morale 0–100: results, playing time for key players, manager motivation.
function updateMorale(game, club) {
  const players = club.playerIds.map((id) => game.players[id]);
  const ranked = [...players].sort((a, b) => weightedRating(b.pos, b.attrs) - weightedRating(a.pos, a.attrs));
  const keyPlayers = new Set(ranked.slice(0, 14).map((player) => player.id));
  const momentum = (club.recent || []).reduce((sum, r) => sum + (r === 'W' ? 1 : r === 'L' ? -1 : 0), 0);
  const motivation = starEffect(motivationQuality(game, club.id));
  for (const player of players) {
    let target = 55 + momentum * 5 + motivation * 10;
    if (keyPlayers.has(player.id) && club.played > 2) {
      const sincePlayed = player.lastPlayed ? daysSince(player.lastPlayed, game.date) : 99;
      target += sincePlayed <= 14 ? 10 : -15;
    }
    const morale = player.morale ?? 60;
    player.morale = Math.round(Math.min(100, Math.max(0, morale + (target - morale) * 0.3)));
  }
}

function daysSince(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}
