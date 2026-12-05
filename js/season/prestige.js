// Success makes a club bigger: titles, promotions, cups and European runs
// add prestige (halved every season, between −3 and +4), which raises the
// club's rating on top of its squad strength — and with it revenue and
// expectations. European results also lift the manager's reputation.

// European campaign of a club this season: { name, ko, roundsWon, won } or null.
export function europeanRun(game, clubId) {
  for (const comp of Object.values(game.competitions || {})) {
    if (comp.kind !== 'europe' || !comp.clubs.includes(clubId)) continue;
    let roundsWon = 0;
    let ko = Boolean(comp.top8?.includes(clubId));
    for (const round of comp.rounds || []) {
      const tie = round.ties.find((t) => t.a === clubId || t.b === clubId);
      if (!tie) continue;
      ko = true;
      if (tie.winner === clubId) roundsWon += 1;
    }
    return { name: comp.name, ko, roundsWon, won: comp.winner === clubId };
  }
  return null;
}

// Reputation for taking part in Europe, added at the end of the season
// (every knockout round won already added +1 during the season).
export function europeanReputation(run) {
  return run ? 2 : 0;
}

function seasonPrestige(game, club, moves, champions) {
  const league = game.leagues[club.leagueId];
  let bonus = 0;
  if (champions.has(club.id)) bonus += league?.tier === 1 ? 1 : 0.4;
  if (moves.up.has(club.id)) bonus += 1.5;
  if (moves.down.has(club.id)) bonus -= 1.5;
  for (const comp of Object.values(game.competitions || {})) {
    if (comp.kind === 'cup' && comp.winner === club.id && comp.prize) bonus += 0.3;
  }
  const run = europeanRun(game, club.id);
  if (run) bonus += (run.ko ? 0.4 : 0) + (run.won ? 1 : 0);
  return bonus;
}

// Adds prestige and returns the change of the club's rating it brings.
function addPrestige(club, bonus) {
  club.prestige = Math.max(-3, Math.min(4, (club.prestige || 0) + bonus));
  const target = Math.round(club.prestige);
  const change = target - (club.prestigeApplied || 0);
  club.prestigeApplied = target;
  return change;
}

// Once per off-season, before club ratings follow their squads; returns the
// rating change from prestige for every club.
export function updatePrestige(game, moves, champions) {
  const change = new Map();
  for (const club of Object.values(game.clubs)) {
    club.prestige = (club.prestige || 0) * 0.5;
    change.set(club.id, addPrestige(club, seasonPrestige(game, club, moves, champions)));
  }
  return change;
}

// Qualifying for Europe raises the rating right at the start of the season.
export function europeEntryPrestige(game) {
  for (const comp of Object.values(game.competitions || {})) {
    if (comp.kind !== 'europe') continue;
    for (const id of comp.clubs) {
      const club = game.clubs[id];
      if (club?.finance) club.level = Math.min(92, club.level + addPrestige(club, 0.4));
    }
  }
}
