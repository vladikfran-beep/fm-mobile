// League-phase draw of the European competitions.
import { randomPairs } from './knockout.js';

// League-phase draw like the real one: clubs are split into pots by strength
// and meet the same number of opponents from every pot (UCL/UEL: 4 pots, two
// from each, one at home and one away; UECL: 6 pots, one from each), avoiding
// clubs of their own country. Then the games are spread over the matchdays.
export function pairings(game, rng, clubs, matchdays) {
  const potCount = matchdays === 8 ? 4 : 6;
  const ranked = [...clubs].sort((a, b) => game.clubs[b].level - game.clubs[a].level);
  const size = ranked.length / potCount;
  const pots = Array.from({ length: potCount }, (_, i) => ranked.slice(i * size, (i + 1) * size));
  spreadCountries(game, pots);
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const rounds = splitMatchdays(rng, clubs, drawOpponents(game, rng, pots, matchdays / potCount), matchdays);
    if (rounds) return rounds;
  }
  return [];
}

// At most two clubs of one country per pot (otherwise they could not avoid
// each other): the weakest extra club swaps with one from the next pot.
function spreadCountries(game, pots) {
  const country = (id) => game.clubs[id].country;
  const count = (pot, code) => pot.filter((id) => country(id) === code).length;
  pots.forEach((pot, i) => {
    const other = pots[i + 1] || pots[i - 1];
    for (let guard = 0; guard < 6; guard += 1) {
      const extra = [...pot].reverse().find((id) => count(pot, country(id)) > 2);
      const swap = extra && other.find((id) => country(id) !== country(extra) && count(pot, country(id)) < 2);
      if (!swap) break;
      pot[pot.indexOf(extra)] = swap;
      other[other.indexOf(swap)] = extra;
    }
  });
}

function shuffled(rng, list) {
  return randomPairs(rng, list.length % 2 ? [...list, null] : list).flat().filter((id) => id !== null);
}

function shuffleWhere(rng, list, ok) {
  let order = shuffled(rng, list);
  for (let i = 0; i < 300 && !ok(order); i += 1) order = shuffled(rng, list);
  return order;
}

// Returns [home, away] games.
function drawOpponents(game, rng, pots, perPot) {
  const apart = (a, b) => game.clubs[a].country !== game.clubs[b].country;
  const games = [];
  pots.forEach((potA, i) => {
    const n = potA.length;
    if (perPot === 2) {
      const cycle = shuffleWhere(rng, potA, (o) => o.every((id, k) => apart(id, o[(k + 1) % n])));
      cycle.forEach((id, k) => games.push([id, cycle[(k + 1) % n]]));
    } else {
      const order = shuffleWhere(rng, potA, (o) => o.every((id, k) => k % 2 || apart(id, o[k + 1])));
      for (let k = 0; k < n; k += 2) games.push(rng.chance(0.5) ? [order[k], order[k + 1]] : [order[k + 1], order[k]]);
    }
    for (let j = i + 1; j < pots.length; j += 1) {
      const p = shuffleWhere(rng, pots[j], (o) => potA.every((a, k) => apart(a, o[k]) && (perPot === 1 || apart(a, o[(k + 1) % n]))));
      potA.forEach((a, k) => {
        if (perPot === 2) games.push([a, p[k]], [p[(k + 1) % n], a]);
        else games.push((i + j) % 2 ? [a, p[k]] : [p[k], a]);
      });
    }
  });
  return games;
}

// Every matchday is a perfect matching of the remaining games.
function splitMatchdays(rng, clubs, games, matchdays) {
  const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const left = new Map(games.map((g) => [key(g[0], g[1]), g]));
  const rounds = [];
  for (let md = 0; md < matchdays; md += 1) {
    const pairs = matchDay(shuffled(rng, clubs), (a, b) => left.has(key(a, b)));
    if (!pairs) return null;
    rounds.push(pairs.map(([a, b]) => {
      const g = left.get(key(a, b));
      left.delete(key(a, b));
      return g;
    }));
  }
  return rounds;
}

// Perfect matching (depth-first; the club with the fewest options goes first).
function matchDay(order, allowed) {
  const used = new Set();
  const pairs = [];
  let steps = 0;
  const search = () => {
    steps += 1;
    if (steps > 3000) return false;
    let a = null;
    let options = null;
    for (const id of order) {
      if (used.has(id)) continue;
      const list = order.filter((b) => b !== id && !used.has(b) && allowed(id, b));
      if (!options || list.length < options.length) { a = id; options = list; }
      if (!list.length) return false;
    }
    if (!a) return true;
    used.add(a);
    for (const b of options) {
      used.add(b);
      pairs.push([a, b]);
      if (search()) return true;
      pairs.pop();
      used.delete(b);
    }
    used.delete(a);
    return false;
  };
  return search() ? pairs : null;
}
