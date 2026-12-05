// Static world data: countries, leagues and clubs at the start of a career.
// Club ids are "<COUNTRY>_<SHORT>", e.g. "ENG_ARS".
import * as eng from './countries/eng.js';
import * as esp from './countries/esp.js';
import * as ita from './countries/ita.js';
import * as ger from './countries/ger.js';
import * as fra from './countries/fra.js';
import * as por from './countries/por.js';
import * as ned from './countries/ned.js';
import * as bel from './countries/bel.js';
import * as tur from './countries/tur.js';
import * as sco from './countries/sco.js';
import * as ukr from './countries/ukr.js';
import { flagOf } from './nations.js';

const SOURCES = [eng, esp, ita, ger, fra, por, ned, bel, tur, sco, ukr];

function toClub(countryId, [short, name, background, text, stadium, level]) {
  return { id: `${countryId}_${short}`, short, name, colors: [background, text], stadium, level };
}

export const COUNTRIES = SOURCES.map(({ country, leagues }) => ({
  ...country,
  flag: flagOf(country.iso),
  leagueIds: leagues.map((league) => league.id),
}));

export const LEAGUES = SOURCES.flatMap(({ country, leagues }) => leagues.map((league) => ({
  ...league,
  country: country.id,
  clubs: league.clubs.map((row) => toClub(country.id, row)),
})));

export const COUNTRY_BY_ID = Object.fromEntries(COUNTRIES.map((country) => [country.id, country]));
export const LEAGUE_BY_ID = Object.fromEntries(LEAGUES.map((league) => [league.id, league]));
