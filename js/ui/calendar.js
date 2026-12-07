// The user's club fixtures for the season, shown as a monthly grid under autosim.
import { h, setChildren } from './dom.js';
import { clubBadge } from './theme.js';
import { compLine, compShort, resultFor, roundLabel, pensText } from './common.js';
import { getSession } from '../state.js';
import { clubFixtures, nextMatchDate } from '../season/season.js';
import { formatDateWithDay } from '../season/dates.js';
import { autosimCard } from './autosim.js';

const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
const MONTHS_SHORT = ['Січ', 'Лют', 'Бер', 'Кві', 'Тра', 'Чер', 'Лип', 'Сер', 'Вер', 'Жов', 'Лис', 'Гру'];
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

let activeMonth = null;
let selectedDate = null;
let lastTodayKey = null;

export function renderCalendar() {
  const { game } = getSession();
  const clubId = game.userClubId;
  const fixtures = clubFixtures(game, clubId).sort((a, b) => (a.date < b.date ? -1 : 1));
  const todayKey = game.date || game.season?.date || nextMatchDate(game) || fixtures[0]?.date || '';
  const todayMonth = todayKey.slice(0, 7);

  const byDate = new Map();
  for (const fixture of fixtures) {
    if (!byDate.has(fixture.date)) byDate.set(fixture.date, []);
    byDate.get(fixture.date).push(fixture);
  }

  const months = monthRange(todayMonth, fixtures.map((f) => f.date.slice(0, 7)));
  if (lastTodayKey !== todayKey) {
    lastTodayKey = todayKey;
    activeMonth = todayMonth;
    selectedDate = todayKey;
  }
  if (!activeMonth || !months.includes(activeMonth)) activeMonth = todayMonth || months[0];
  if (!selectedDate) selectedDate = todayKey;

  const played = fixtures.filter((f) => f.result).length;
  const board = h('div', { class: 'cal-board' });

  const paint = () => {
    const dayFixtures = byDate.get(selectedDate) || [];
    setChildren(board,
      h('div', { class: 'cal-head' },
        h('span', { class: 'muted small' }, `Зіграно ${played} з ${fixtures.length}`),
        todayMonth && activeMonth !== todayMonth
          ? h('button', {
            type: 'button',
            class: 'cal-month-tab is-active',
            onClick: () => { activeMonth = todayMonth; selectedDate = todayKey; paint(); },
          }, 'Сьогодні')
          : null),
      h('div', { class: 'cal-months' },
        months.map((key) => {
          const m = Number(key.slice(5)) - 1;
          return h('button', {
            type: 'button',
            class: `cal-month-tab${key === activeMonth ? ' is-active' : ''}`,
            onClick: () => { activeMonth = key; paint(); },
          }, `${MONTHS_SHORT[m]} ${key.slice(2, 4)}`);
        })),
      h('section', { class: 'card' },
        h('h2', { class: 'card-title' }, `${MONTHS[Number(activeMonth.slice(5)) - 1]} ${activeMonth.slice(0, 4)}`),
        h('div', { class: 'cal-weekdays' }, WEEKDAYS.map((day) => h('span', {}, day))),
        h('div', { class: 'cal-grid' },
          monthDays(activeMonth).map((cell) => dayCell(game, cell, todayKey, byDate.get(cell.key) || [], clubId, () => {
            selectedDate = cell.key;
            if (cell.outside) activeMonth = cell.key.slice(0, 7);
            paint();
          })))),
      h('section', { class: 'card card-flush cal-detail' },
        h('h2', { class: 'card-title' }, selectedDate ? formatDateWithDay(selectedDate) : 'Вибраний день'),
        dayFixtures.length
          ? dayFixtures.map((fixture) => calendarRow(game, fixture, clubId))
          : h('p', { class: 'muted small cal-empty' }, 'Матчів немає')));
  };

  paint();
  return h('div', {}, autosimCard(), board);
}

function monthRange(todayMonth, fixtureMonths) {
  const all = [todayMonth, ...fixtureMonths].filter(Boolean).sort();
  if (!all.length) return [];
  const out = [];
  let cur = all[0];
  const end = all[all.length - 1];
  while (cur <= end) {
    out.push(cur);
    cur = shiftMonth(cur, 1);
  }
  return out;
}

function shiftMonth(key, delta) {
  const d = new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5)) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthDays(monthKey) {
  const year = Number(monthKey.slice(0, 4));
  const monthIdx = Number(monthKey.slice(5)) - 1;
  const firstDow = (new Date(Date.UTC(year, monthIdx, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const total = Math.ceil((firstDow + daysInMonth) / 7) * 7;
  const cells = [];
  for (let i = 0; i < total; i += 1) {
    const dayNum = i - firstDow + 1;
    const d = new Date(Date.UTC(year, monthIdx, dayNum));
    const key = d.toISOString().slice(0, 10);
    cells.push({ key, day: d.getUTCDate(), outside: dayNum < 1 || dayNum > daysInMonth });
  }
  return cells;
}

function dayCell(game, cell, todayKey, dayFixtures, clubId, onSelect) {
  const fixture = dayFixtures[0] || null;
  const opponent = fixture ? game.clubs[fixture.home === clubId ? fixture.away : fixture.home] : null;
  const score = fixture ? fixtureScore(fixture, clubId) : '';
  const dot = fixture ? resultDotClass(fixture, clubId) : '';
  const place = fixture ? (fixture.neutral ? 'Н' : fixture.home === clubId ? 'Д' : 'В') : '';

  return h('button', {
    type: 'button',
    class: dayClasses(game, cell.key, todayKey, fixture, cell.outside, cell.key === selectedDate),
    onClick: onSelect,
  },
  h('span', { class: 'cal-num' }, String(cell.day)),
  fixture && opponent
    ? (score
      ? h('span', { class: 'cal-score' },
        dot ? h('span', { class: `cal-dot ${dot}` }) : null,
        score)
      : [
        clubBadge(opponent, 20),
        h('span', { class: 'cal-meta' }, place),
      ])
    : null);
}

function calendarRow(game, fixture, clubId) {
  const home = fixture.home === clubId;
  const opponent = game.clubs[home ? fixture.away : fixture.home];
  const result = resultFor(fixture, clubId);
  const score = fixtureScore(fixture, clubId);
  return h('div', { class: 'cal-row' },
    h('span', { class: 'cal-date muted small' }, formatDateWithDay(fixture.date)),
    h('span', { class: 'cal-main' },
      clubBadge(opponent, 26),
      h('span', { class: 'list-text' },
        h('strong', {}, opponent.name),
        compLine(game, fixture.comp, [fixture.neutral ? 'Нейтр.' : home ? 'Вдома' : 'Виїзд', compShort(game, fixture.comp),
          typeof fixture.round === 'number' ? '' : roundLabel(fixture), pensText(fixture, !home)].filter(Boolean).join(' · ')))),
    result ? h('span', { class: `pill pill-${result} pill-score` }, score) : h('span', { class: 'muted small' }, '–'),
  );
}

function compClass(game, fixture) {
  if (fixture.home === game.userNationId || fixture.away === game.userNationId) return 'comp-nation';
  if (fixture.comp === game.clubs[game.userClubId]?.leagueId) return 'comp-league';
  return 'comp-cup';
}

function dayClasses(game, dayKey, todayKey, fixture, outside, selected) {
  const classes = ['cal-day'];
  if (outside) classes.push('is-outside');
  if (todayKey && dayKey === todayKey) classes.push('is-today');
  if ((todayKey && dayKey < todayKey) || fixture?.result) classes.push('is-past');
  else if (!todayKey || dayKey > todayKey) classes.push('is-future');
  if (selected) classes.push('is-selected');
  if (fixture) classes.push('is-match', compClass(game, fixture));
  return classes.join(' ');
}

function fixtureScore(fixture, clubId) {
  if (!fixture.result) return '';
  const home = fixture.home === clubId;
  return home ? `${fixture.result[0]}:${fixture.result[1]}` : `${fixture.result[1]}:${fixture.result[0]}`;
}

function resultDotClass(fixture, clubId) {
  if (!fixture.result) return '';
  const home = fixture.home === clubId;
  const gf = home ? fixture.result[0] : fixture.result[1];
  const ga = home ? fixture.result[1] : fixture.result[0];
  return gf > ga ? 'res-w' : gf < ga ? 'res-l' : 'res-d';
}
