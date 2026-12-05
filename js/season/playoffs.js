// Promotion play-offs and relegation play-offs after the league seasons, in
// each country's real format. Seeds: S0.. = clubs of the lower league in the
// play-off places, R0.. = clubs of the upper league in the relegation
// play-off places, W0.. = winners of the previous round's ties.
// A tie is [first-leg host, second-leg host]; single matches are hosted by
// the first club unless the round is neutral.
import { standings, leagueFinished } from './season.js';
import { scheduleRound, finishRound } from '../cups/knockout.js';
import { addDays } from './dates.js';
import { addMessage } from '../inbox.js';

const ENGLISH = [
  { name: 'Півфінал плей-оф', legs: 2, ties: [['S3', 'S0'], ['S2', 'S1']] },
  { name: 'Фінал плей-оф', legs: 1, neutral: true, ties: [['W0', 'W1']] },
];
const SPANISH = [
  { name: 'Півфінал плей-оф', legs: 2, ties: [['S3', 'S0'], ['S2', 'S1']] },
  { name: 'Фінал плей-оф', legs: 2, ties: [['W1', 'W0']] },
];
const ITALIAN = [
  { name: 'Попередній раунд', legs: 1, ties: [['S2', 'S5'], ['S3', 'S4']] },
  { name: 'Півфінал плей-оф', legs: 2, ties: [['W1', 'S0'], ['W0', 'S1']] },
  { name: 'Фінал плей-оф', legs: 2, ties: [['W1', 'W0']] },
];
const FRENCH = [
  { name: 'Плей-оф, 1-й раунд', legs: 1, ties: [['S1', 'S2']] },
  { name: 'Плей-оф, 2-й раунд', legs: 1, ties: [['S0', 'W0']] },
  { name: 'Стикові матчі', legs: 2, ties: [['W0', 'R0']], decisive: true },
];

// key: lower league; upper: relegation play-off places of the league above.
export const PLAYOFFS = {
  eng2: { seeds: [3, 6], rounds: ENGLISH },
  eng3: { seeds: [3, 6], rounds: ENGLISH },
  eng4: { seeds: [4, 7], rounds: ENGLISH },
  esp2: { seeds: [3, 6], rounds: SPANISH },
  ita2: { seeds: [3, 8], rounds: ITALIAN },
  fra2: { seeds: [3, 5], upper: [16, 16], rounds: FRENCH },
  ger2: { seeds: [3, 3], upper: [16, 16], rounds: [{ name: 'Стикові матчі', legs: 2, ties: [['S0', 'R0']], decisive: true }] },
  ukr2: { seeds: [3, 4], upper: [13, 14], rounds: [{ name: 'Стикові матчі', legs: 2, ties: [['S1', 'R0'], ['S0', 'R1']], decisive: true }] },
};

export function upperLeague(game, league) {
  return Object.values(game.leagues).find((l) => l.country === league.country && l.tier === league.tier - 1) || null;
}

const positions = (game, leagueId, [from, to]) => standings(game, leagueId).slice(from - 1, to).map((row) => row.clubId);

// Creates the play-offs of every league whose season (and the one above) is over.
export function setupPlayoffs(game) {
  for (const [leagueId, spec] of Object.entries(PLAYOFFS)) {
    const id = `po_${leagueId}`;
    const league = game.leagues[leagueId];
    if (!league || game.competitions[id] || !leagueFinished(game, leagueId)) continue;
    const upper = upperLeague(game, league);
    if (!upper || !leagueFinished(game, upper.id)) continue;
    const comp = {
      id, kind: 'playoff', country: league.country, leagueId, upperId: upper.id,
      name: spec.upper ? `Стикові матчі · ${league.name}` : `Плей-оф · ${league.name}`,
      seeds: positions(game, leagueId, spec.seeds), upperSeeds: spec.upper ? positions(game, upper.id, spec.upper) : [],
      rounds: [], byes: [], winner: null, promoted: [], relegated: [],
    };
    game.competitions[id] = comp;
    scheduleSpecRound(game, comp, []);
  }
}

function scheduleSpecRound(game, comp, winners) {
  const spec = PLAYOFFS[comp.leagueId].rounds[comp.rounds.length];
  const resolve = (ref) => ({ S: comp.seeds, R: comp.upperSeeds, W: winners })[ref[0]][Number(ref.slice(1))];
  const start = addDays(game.date, 3);
  const dates = spec.legs === 2 ? [start, addDays(start, 4)] : [start];
  scheduleRound(game, comp, spec.name, spec.ties.map((tie) => tie.map(resolve)), dates, Boolean(spec.neutral));
}

export function progressPlayoff(game, comp, rng) {
  if (comp.winner) return;
  const winners = finishRound(game, comp, rng);
  if (!winners) return;
  const spec = PLAYOFFS[comp.leagueId];
  if (comp.rounds.length < spec.rounds.length) {
    scheduleSpecRound(game, comp, winners);
    return;
  }
  const lower = new Set(game.leagues[comp.leagueId].clubIds);
  if (spec.upper) {
    for (const tie of comp.rounds[comp.rounds.length - 1].ties) {
      const upperClub = lower.has(tie.a) ? tie.b : tie.a;
      if (lower.has(tie.winner)) { comp.promoted.push(tie.winner); comp.relegated.push(upperClub); }
    }
  } else {
    comp.promoted.push(winners[0]);
  }
  comp.winner = winners[0];
  const mine = comp.rounds.some((round) => round.ties.some((tie) => tie.a === game.userClubId || tie.b === game.userClubId));
  if (mine) {
    const text = comp.promoted.includes(game.userClubId) ? 'Ти виграв плей-оф — клуб підвищується в класі!'
      : comp.relegated.includes(game.userClubId) ? 'Стикові матчі програно — клуб вилітає.' : 'Плей-оф завершено.';
    addMessage(game, { type: 'season', title: comp.name, text });
  }
}
