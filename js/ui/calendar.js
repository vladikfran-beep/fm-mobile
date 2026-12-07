// The user's club fixtures for the season, grouped by month.
import { h } from './dom.js';
import { clubBadge } from './theme.js';
import { compLine, compShort, resultFor, roundLabel, pensText } from './common.js';
import { getSession } from '../state.js';
import { clubFixtures } from '../season/season.js';
import { formatDateWithDay } from '../season/dates.js';
import { autosimCard } from './autosim.js';

const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];

export function renderCalendar() {
  const { game } = getSession();
  const clubId = game.userClubId;
  const fixtures = clubFixtures(game, clubId).sort((a, b) => (a.date < b.date ? -1 : 1));
  const groups = new Map();
  for (const fixture of fixtures) {
    const key = fixture.date.slice(0, 7);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(fixture);
  }
  const played = fixtures.filter((f) => f.result).length;
  return [
    autosimCard(),
    h('p', { class: 'muted small' }, `Зіграно ${played} з ${fixtures.length}`),
    [...groups.entries()].map(([key, list]) => h('section', { class: 'card card-flush' },
      h('h2', { class: 'card-title' }, `${MONTHS[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`),
      list.map((fixture) => calendarRow(game, fixture, clubId)))),
  ];
}

function calendarRow(game, fixture, clubId) {
  const home = fixture.home === clubId;
  const opponent = game.clubs[home ? fixture.away : fixture.home];
  const result = resultFor(fixture, clubId);
  const score = fixture.result ? (home ? `${fixture.result[0]}:${fixture.result[1]}` : `${fixture.result[1]}:${fixture.result[0]}`) : '';
  return h('div', { class: 'cal-row' },
    h('span', { class: 'cal-date muted small' }, formatDateWithDay(fixture.date)),
    h('span', { class: 'cal-main' },
      clubBadge(opponent, 26),
      h('span', { class: 'list-text' },
        h('strong', {}, opponent.name),
        compLine(game, fixture.comp, [fixture.neutral ? 'Нейтр.' : home ? 'Вдома' : 'Виїзд', compShort(game, fixture.comp),
          typeof fixture.round === 'number' ? '' : roundLabel(fixture), pensText(fixture, !home)].filter(Boolean).join(' · ')))),
    result ? h('span', { class: `pill pill-${result} pill-score` }, score) : h('span', { class: 'muted small' }, '—'),
);
}

function compClass(game, fixture) {
  if (fixture.home === game.userNationId || fixture.away === game.userNationId) return 'comp-nation';
  if (fixture.comp === game.clubs[game.userClubId]?.leagueId) return 'comp-league';
  return 'comp-cup';
}

function dayClasses(game, dayKey, todayKey, fixture) {
  const classes = ['cal-day'];
  if (dayKey < todayKey) classes.push('is-past');
  else if (dayKey === todayKey) classes.push('is-today');
  else classes.push('is-future');

  if (fixture) classes.push('is-match', compClass(game, fixture));
  return classes.join(' ');
}

function fixtureScore(fixture, clubId) {
  if (!fixture.result) return '';
  const home = fixture.home === clubId;
  return home ? `${fixture.result[0]}:${fixture.result[1]}` : `${fixture.result[1]}:${fixture.result[0]}`;
}
}
