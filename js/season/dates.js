// Calendar dates as 'YYYY-MM-DD' strings (UTC, no time zones involved).
const DAY_MS = 86400000;

const toTime = (date) => Date.parse(`${date}T00:00:00Z`);
const fromTime = (time) => new Date(time).toISOString().slice(0, 10);

export function addDays(date, days) {
  return fromTime(toTime(date) + days * DAY_MS);
}

export function daysBetween(from, to) {
  return Math.round((toTime(to) - toTime(from)) / DAY_MS);
}

// 0 = Sunday … 6 = Saturday
export function weekday(date) {
  return new Date(toTime(date)).getUTCDay();
}

// All dates with the given weekday in [from, to].
export function weekdaysBetween(from, to, day) {
  const dates = [];
  let date = addDays(from, (day - weekday(from) + 7) % 7);
  while (date <= to) {
    dates.push(date);
    date = addDays(date, 7);
  }
  return dates;
}

const MONTHS = ['січ.', 'лют.', 'бер.', 'квіт.', 'трав.', 'черв.', 'лип.', 'серп.', 'вер.', 'жовт.', 'лист.', 'груд.'];
const WEEKDAYS = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export function formatDate(date, withYear = false) {
  const [year, month, day] = date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}${withYear ? ` ${year}` : ''}`;
}

export function formatDateWithDay(date) {
  return `${WEEKDAYS[weekday(date)]}, ${formatDate(date)}`;
}
