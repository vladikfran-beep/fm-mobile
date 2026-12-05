// League fixture lists: round robin and spreading rounds over the season.
import { addDays, weekdaysBetween } from './dates.js';

const SATURDAY = 6;
const TUESDAY = 2;

// International breaks: 1st Saturday of September, 2nd of October,
// 3rd of November and the last one of March.
export function breakSaturdays(year) {
  const sep = weekdaysBetween(`${year}-09-01`, `${year}-09-30`, SATURDAY);
  const oct = weekdaysBetween(`${year}-10-01`, `${year}-10-31`, SATURDAY);
  const nov = weekdaysBetween(`${year}-11-01`, `${year}-11-30`, SATURDAY);
  const mar = weekdaysBetween(`${year + 1}-03-01`, `${year + 1}-03-31`, SATURDAY);
  return [sep[0], oct[1], nov[2], mar[mar.length - 1]];
}

function internationalBreaks(year) {
  return new Set(breakSaturdays(year));
}

export function seasonWeekends(year) {
  const breaks = internationalBreaks(year);
  return weekdaysBetween(`${year}-08-09`, `${year + 1}-05-23`, SATURDAY).filter((date) => !breaks.has(date));
}

// Tuesdays for extra league rounds, avoiding international-break weeks.
export function seasonMidweeks(year) {
  const breaks = internationalBreaks(year);
  return weekdaysBetween(`${year}-08-19`, `${year + 1}-04-28`, TUESDAY)
    .filter((date) => !breaks.has(addDays(date, -3)) && !breaks.has(addDays(date, 4)));
}

function shuffle(rng, list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Circle method. Returns rounds of [home, away] pairs; every cycle swaps venues.
export function roundRobin(clubIds, cycles, rng) {
  const teams = shuffle(rng, clubIds);
  const n = teams.length;
  const base = [];
  for (let round = 0; round < n - 1; round += 1) {
    const pairs = [];
    for (let i = 0; i < n / 2; i += 1) pairs.push([teams[i], teams[n - 1 - i]]);
    base.push(pairs);
    teams.splice(1, 0, teams.pop());
  }
  balanceVenues(base);
  const rounds = [];
  for (let cycle = 0; cycle < cycles; cycle += 1) {
    rounds.push(...base.map((pairs) => (cycle % 2 === 0 ? pairs : pairs.map(([a, b]) => [b, a]))));
  }
  return rounds;
}

// Home or away for each pair, round by round: the team that has been at
// home more often (or was at home last time) travels.
function balanceVenues(rounds) {
  const balance = new Map();
  const last = new Map();
  const lean = (team) => (balance.get(team) || 0) * 2 + (last.get(team) || 0);
  for (const pairs of rounds) {
    pairs.forEach((pair, index) => {
      const [a, b] = pair;
      if (lean(a) > lean(b)) pairs[index] = [b, a];
      const [home, away] = pairs[index];
      balance.set(home, (balance.get(home) || 0) + 1);
      balance.set(away, (balance.get(away) || 0) - 1);
      last.set(home, 1);
      last.set(away, -1);
    });
  }
}

// Dates for `count` rounds: weekends first, extra rounds on Tuesdays.
export function spreadRounds(count, weekends, midweeks) {
  if (count <= weekends.length) {
    return Array.from({ length: count }, (_, i) => weekends[Math.round((i * (weekends.length - 1)) / Math.max(1, count - 1))]);
  }
  const extra = count - weekends.length;
  const chosen = Array.from({ length: extra }, (_, i) => midweeks[Math.floor(((i + 0.5) * midweeks.length) / extra)]);
  return [...weekends, ...chosen].sort();
}
