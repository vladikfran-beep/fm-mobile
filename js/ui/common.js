// Small building blocks shared by match, calendar and table screens.
import { h } from './dom.js';
import { clubBadge } from './theme.js';
import { COUNTRY_BY_ID } from '../../data/index.js';

// League names repeat across countries ("Прем'єр-ліга"), so leagues get a flag.
export function compName(game, comp) {
  const league = game.leagues[comp];
  if (league) return `${COUNTRY_BY_ID[league.country]?.flag || ''} ${league.name}`.trim();
  if (game.competitions && game.competitions[comp]) return game.competitions[comp].name;
  return comp;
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

// "Home 2:1 Away" row; result or "–:–" when not played.
export function fixtureRow(game, fixture, { highlight, onClick } = {}) {
  const home = game.clubs[fixture.home];
  const away = game.clubs[fixture.away];
  const score = fixture.result ? `${fixture.result[0]}:${fixture.result[1]}` : '–:–';
  return h(onClick ? 'button' : 'div', { class: highlight ? 'fixture-row mine' : 'fixture-row', onClick },
    h('span', { class: 'fx-team fx-home' }, h('span', { class: 'name' }, home.name), clubBadge(home, 22)),
    h('strong', { class: 'fx-score' }, score),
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
