// Small building blocks shared by match, calendar and table screens.
import { h } from './dom.js';
import { clubBadge } from './theme.js';
import { compEmblem } from './emblems.js';
import { brandOf, brandShort } from '../../data/brands.js';
import { COUNTRY_BY_ID } from '../../data/index.js';

// Leagues get their country's flag, except next to their own emblem.
export function compName(game, comp, flag = true) {
  const league = game.leagues[comp];
  if (league) return flag ? `${COUNTRY_BY_ID[league.country]?.flag || ''} ${league.name}`.trim() : league.name;
  if (game.competitions && game.competitions[comp]) return game.competitions[comp].name;
  if (game.intl?.comps?.[comp]) return game.intl.comps[comp].name;
  return comp;
}

// Everyday name for tight rows: "УПЛ", "FA Cup".
export function compShort(game, comp) {
  return brandShort(comp, compName(game, comp, false));
}

// A line naming a competition, led by its emblem.
export function compLine(game, comp, text, className = 'muted small') {
  return h('span', { class: `${className} comp-line` }, compEmblem(comp, 16), h('span', {}, text));
}

// Header band of a league or cup page in the competition's colours.
export function compBanner(game, compId) {
  const brand = brandOf(compId);
  const league = game.leagues[compId];
  const comp = game.competitions?.[compId];
  if (!brand || !(league || comp)) return null;
  const country = COUNTRY_BY_ID[(league || comp).country];
  const year = game.season.startYear;
  const kind = league ? `${league.tier}-й дивізіон` : comp.kind === 'europe' ? 'Клубний турнір УЄФА' : compId.startsWith('super_') ? 'Суперкубок' : 'Кубок';
  const where = country ? `${country.flag} ${country.name}` : 'Європа';
  return h('section', { class: 'card comp-banner', style: { '--c1': brand.colors[0], '--c2': brand.colors[1] } },
    compEmblem(compId, 54, { invert: true }),
    h('div', { class: 'comp-banner-text' },
      h('h2', {}, league ? league.name : comp.name),
      h('p', { class: 'small' }, `${where} · ${kind} · ${year}/${String(year + 1).slice(2)}`)));
}

export function shortName(player) {
  if (!player) return '—';
  const space = player.name.indexOf(' ');
  return space > 0 ? player.name.slice(space + 1) : player.name;
}

export function formPills(recent) {
  return h('span', { class: 'form-pills' },
    [...(recent || [])].reverse().map((result) => h('span', { class: `pill pill-${result}` }, result === 'W' ? 'В' : result === 'D' ? 'Н' : 'П')));
}

// "тур 5" for league rounds, the stage name for knockout rounds.
export function roundLabel(fixture) {
  return typeof fixture.round === 'number' ? `тур ${fixture.round}` : fixture.round;
}

// Penalty shoot-out score, optionally from the away side's point of view.
export function pensText(fixture, flip = false) {
  if (!fixture.pens) return '';
  const [a, b] = flip ? [fixture.pens[1], fixture.pens[0]] : fixture.pens;
  return `пен. ${a}:${b}`;
}

// "1-й матч: Арсенал 2:1 Барселона" before and during the second leg.
export function firstLegText(game, fixture) {
  if (fixture.tie?.leg !== 2) return '';
  const tie = game.competitions[fixture.comp]?.rounds[fixture.tie.round]?.ties[fixture.tie.index];
  const first = tie && game.season.fixtures[tie.fixtures[0]];
  if (!first?.result) return '';
  return `1-й матч: ${game.clubs[first.home].name} ${first.result[0]}:${first.result[1]} ${game.clubs[first.away].name}`;
}

// "Home 2:1 Away" row; result or "–:–" when not played.
export function fixtureRow(game, fixture, { highlight, onClick } = {}) {
  const home = game.clubs[fixture.home];
  const away = game.clubs[fixture.away];
  const score = fixture.result ? `${fixture.result[0]}:${fixture.result[1]}` : '–:–';
  return h(onClick ? 'button' : 'div', { class: highlight ? 'fixture-row mine' : 'fixture-row', onClick },
    h('span', { class: 'fx-team fx-home' }, h('span', { class: 'name' }, home.name), clubBadge(home, 22)),
    h('strong', { class: 'fx-score' }, score, fixture.pens ? h('small', { class: 'fx-pens' }, pensText(fixture)) : null),
    h('span', { class: 'fx-team' }, clubBadge(away, 22), h('span', { class: 'name' }, away.name)),
  );
}

// W/D/L from the point of view of a club.
export function resultFor(fixture, clubId) {
  if (!fixture.result) return null;
  const [hg, ag] = fixture.result;
  const own = fixture.home === clubId ? hg : ag;
  const other = fixture.home === clubId ? ag : hg;
  return own > other ? 'W' : own < other ? 'L' : 'D';
}
