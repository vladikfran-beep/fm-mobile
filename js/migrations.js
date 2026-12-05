// Save migrations. Key = schema version to migrate FROM; value turns a game
// of that version into the next one. Never edit a step once released.
import { buildWorld, addBackgroundClubs } from './world/build.js';
import { archetypeStars, MODES } from './manager.js';
import { initCareerState } from './season/init.js';
import { generateStaff } from './staff.js';
import { initFinances } from './economy.js';
import { addFreeAgents, initAddedClub } from './season/init.js';
import { setupSeasonCompetitions } from './cups/index.js';
import { initAssociations } from './cups/europe.js';
import { addMessage } from './inbox.js';
import { brandName } from '../data/brands.js';
import { loanStart } from './loans.js';
import { squadAverage, overall } from './players.js';
import { createRng } from './rng.js';
import { ground } from './stadium.js';
import { facilities } from './facilities.js';
import { setupInternational } from './nations/competitions.js';
import { ensureNationalTeams } from './nations/teams.js';

export const MIGRATIONS = {
  // v1 (stage 1): only Premier League clubs, no players.
  // v2: full world with players, game mode and manager stars.
  1: (game) => {
    const world = buildWorld(game.careerId, game.season.startYear);
    const clubId = `ENG_${game.userClubId}`;
    return {
      careerId: game.careerId,
      createdAt: game.createdAt,
      mode: 'free',
      manager: {
        name: game.manager.name,
        archetype: 'balanced',
        stars: archetypeStars('balanced', 'free'),
        reputation: MODES.free.reputation,
      },
      season: { startYear: game.season.startYear },
      userClubId: world.clubs[clubId] ? clubId : 'ENG_ARS',
      ...world,
    };
  },
  // v3: player condition/form/stats, club tactics, season fixtures and calendar.
  2: (game) => {
    initCareerState(game);
    return game;
  },
  // v4: coaching staff, training settings, matches-played counter.
  3: (game) => {
    for (const club of Object.values(game.clubs)) {
      club.training = club.training || { focus: 'balanced', intensity: 2 };
      club.played = club.played || 0;
    }
    if (!game.staff) generateStaff(game);
    return game;
  },
  // v5: contracts, wages, club finances, free agents, inbox.
  4: (game) => {
    if (!Object.values(game.clubs)[0].finance) initFinances(game);
    if (!game.freeAgents) addFreeAgents(game, createRng(`${game.careerId}-agents`));
    game.inbox = game.inbox || [];
    game.negotiations = game.negotiations || {};
    return game;
  },
  // v6: clubs of the other UEFA associations, coefficients, cups, super cups
  // and European competitions. A season already under way gets them next season.
  5: (game) => {
    if (!Object.values(game.clubs).some((club) => club.background)) {
      const rng = createRng(`${game.careerId}-background`);
      const before = new Set(Object.keys(game.clubs));
      addBackgroundClubs(game, rng, game.season.startYear);
      for (const club of Object.values(game.clubs)) if (!before.has(club.id)) initAddedClub(game, rng, club);
    }
    if (!game.associations) initAssociations(game);
    if (!game.competitions) {
      if (game.season.fixtures.some((fixture) => fixture.result)) {
        game.competitions = {};
        addMessage(game, { type: 'season', title: 'Кубки та єврокубки', text: 'Національні кубки, суперкубки й єврокубки стартують з наступного сезону.' });
      } else {
        setupSeasonCompetitions(game);
      }
    }
    return game;
  },
  // v7: off-season — club strength baseline, career history, manager trophies.
  6: (game) => {
    for (const club of Object.values(game.clubs)) if (club.squadAvg === undefined) club.squadAvg = squadAverage(game, club);
    game.history = game.history || [];
    game.manager.trophies = game.manager.trophies || [];
    return game;
  },
  // v8: season records — league history and awards, club honours, careers.
  7: (game) => {
    game.records = game.records || { leagues: {}, honours: {} };
    // League-only stats start from the season's totals so far (best estimate).
    for (const player of Object.values(game.players)) {
      const s = player.stats;
      if (!s || s.lgGoals !== undefined) continue;
      s.lgApps = s.apps;
      s.lgGoals = s.goals;
      s.lgAssists = s.assists;
    }
    return game;
  },
  // v9: world awards (Ballon d'Or and co.) in records, players' award lists.
  8: (game) => {
    game.records = game.records || { leagues: {}, honours: {} };
    game.records.world = game.records.world || [];
    return game;
  },
  // v10: per-competition player stats (stats.split), contract reminder flag.
  9: (game) => {
    game.contractReminder = game.contractReminder ?? null;
    return game;
  },
  // v11: player development (seasonOvr, focus, alt positions, retraining),
  // youth intake day, youth chance setting.
  10: (game) => {
    for (const player of Object.values(game.players)) player.seasonOvr = player.seasonOvr ?? overall(player);
    game.youthIntake = game.youthIntake || null;
    return game;
  },
  // v12: player talks and promises, press conferences, mid-season job offers.
  11: (game) => {
    game.press = game.press || null;
    game.midJob = game.midJob ?? null;
    return game;
  },
  // v13: the user's club as a business — ground (capacity, tickets,
  // expansion), facilities, sponsor; split season income.
  12: (game) => {
    const club = game.clubs[game.userClubId];
    if (club.finance) { ground(game, club); facilities(club); }
    return game;
  },
  // v14: scouting network, transfer news log, deadline day flags; loans may
  // carry an option to buy, players a sell-on clause.
  13: (game) => {
    game.transferLog = game.transferLog || [];
    game.scouting = game.scouting || { region: null, known: [], finds: [], lastReport: null };
    return game;
  },
  // v15: captain and set-piece takers of the user's club; match summaries
  // carry richer stats (box/outside shots, big chances, corners, fouls…).
  14: (game) => {
    const club = game.clubs[game.userClubId];
    club.captain = club.captain || null;
    club.setPieces = club.setPieces || null;
    return game;
  },
  // v16: national teams (game.nationalTeams, squad fillers with
  // nationalPool), international competitions (game.intl), the user's
  // national team (userNationId), caps. A save past the start of the
  // autumn window gets its competitions from next season.
  15: (game) => {
    if (game.date < `${game.season.startYear}-09-01`) setupInternational(game);
    else {
      ensureNationalTeams(game);
      game.intl = { comps: {}, nl: null, history: [] };
    }
    game.userNationId = game.userNationId || null;
    return game;
  },
  // v17: club prestige (rating grows with success), UEFA prize money tracked
  // separately, rating and reputation changes since the last off-season.
  16: (game) => {
    for (const club of Object.values(game.clubs)) {
      club.prestige = club.prestige || 0;
      club.prestigeApplied = club.prestigeApplied || 0;
      if (club.finance) club.finance.season.euro = club.finance.season.euro || 0;
    }
    return game;
  },
  // v18: UEFA club coefficients (counted from now on; the 20 % association
  // floor gives every club a value right away).
  17: (game) => game,
  // v19: leagues and cups carry their official (title-sponsor) names.
  18: (game) => {
    for (const league of Object.values(game.leagues)) league.name = brandName(league.id, league.name);
    for (const comp of Object.values(game.competitions || {})) comp.name = brandName(comp.id, comp.name);
    return game;
  },
  // v20: loans remember how they started (rating, season numbers), so the
  // Оренди screen counts a loan's matches; loans already running start now.
  19: (game) => {
    for (const player of Object.values(game.players)) {
      if (player.loan && !player.loan.start) player.loan.start = loanStart(game, player);
    }
    return game;
  },
};
