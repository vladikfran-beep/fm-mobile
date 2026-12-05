// Calendar auto-simulation card: pick how far to go, watch the days pass,
// stop any time. The run pauses itself when the calendar is left.
import { h, notifyError, setChildren } from './dom.js';
import { clubBadge } from './theme.js';
import { navigate } from '../router.js';
import { getSession, persist } from '../state.js';
import { formatDateWithDay, daysBetween } from '../season/dates.js';
import { stepDay, autosimTarget, AUTOSIM_MODES } from '../season/autosim.js';
import { resultFor, compName } from './common.js';
import { liveInProgress } from './matchView.js';

const DELAYS = { 1: 260, 2: 110, 4: 0 };
const SAVE_EVERY_DAYS = 14;

const run = {
  mode: 'week', playUser: true, stopOnEvents: true, speed: 1,
  active: false, startDate: null, target: null, days: 0, feed: [], reason: null, action: null,
};

let card = null;

export function autosimCard() {
  card = h('section', { class: 'card autosim' });
  paint();
  return card;
}

function paint() {
  if (!card) return;
  const { game } = getSession();
  setChildren(card, ...[run.active ? runningView(game) : setupView(game)].flat(Infinity).filter(Boolean));
}

function chip(label, selected, onClick) {
  return h('button', { class: selected ? 'chip selected' : 'chip', 'aria-pressed': String(selected), onClick }, label);
}

function setupView(game) {
  if (game.season.finished) {
    return [h('h2', {}, 'Автосимуляція'), h('p', { class: 'muted' }, 'Сезон завершено.'),
      h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate('/season') }, 'Підсумки сезону')];
  }
  return [
    h('h2', {}, 'Автосимуляція'),
    h('div', { class: 'chip-row' }, Object.entries(AUTOSIM_MODES).map(([id, mode]) => chip(mode.label, run.mode === id, () => { run.mode = id; paint(); }))),
    h('div', { class: 'chip-row' },
      chip('Мої матчі грає асистент', run.playUser && run.mode !== 'match', () => { run.playUser = !run.playUser; paint(); }),
      chip('Зупинятися на подіях', run.stopOnEvents, () => { run.stopOnEvents = !run.stopOnEvents; paint(); })),
    h('p', { class: 'muted small' }, run.mode === 'match' || !run.playUser
      ? 'Зупиниться перед твоїм матчем — зіграєш його сам.'
      : 'Твої матчі зіграються швидкою симуляцією зі складом від асистента або твоїм.'),
    run.reason ? h('p', { class: 'small' }, run.reason) : null,
    run.action ? h('button', { class: 'btn btn-block', onClick: () => navigate(run.action.path) }, run.action.label) : null,
    feedView(game),
    h('button', { class: 'btn btn-primary btn-block', onClick: start }, 'Почати'),
  ];
}

function progress(game) {
  if (run.target) return Math.min(1, daysBetween(run.startDate, game.date) / Math.max(1, daysBetween(run.startDate, run.target)));
  const fixtures = game.season.fixtures;
  return fixtures.filter((f) => f.result).length / fixtures.length;
}

function runningView(game) {
  return [
    h('p', { class: 'muted small center' }, `Автосимуляція · ${AUTOSIM_MODES[run.mode].label}`),
    h('p', { class: 'autosim-date center' }, formatDateWithDay(game.date)),
    h('div', { class: 'autosim-bar' }, h('span', { style: `width:${Math.round(progress(game) * 100)}%` })),
    h('p', { class: 'muted small center' }, `Минуло днів: ${run.days} · матчів твоєї команди: ${run.feed.length}`),
    feedView(game),
    h('div', { class: 'live-controls' },
      h('button', { class: 'btn', onClick: () => { run.speed = run.speed === 4 ? 1 : run.speed * 2; paint(); } }, `${run.speed}×`),
      h('button', { class: 'btn btn-primary', onClick: () => finish('Зупинено.') }, 'Стоп')),
  ];
}

function feedView(game) {
  if (!run.feed.length) return null;
  return h('div', { class: 'autosim-feed' }, run.feed.slice(-6).reverse().map(({ fixtureId }) => {
    const fixture = game.season.fixtures[fixtureId];
    if (!fixture?.result) return null;
    const home = fixture.home === game.userClubId;
    const opponent = game.clubs[home ? fixture.away : fixture.home];
    const score = home ? `${fixture.result[0]}:${fixture.result[1]}` : `${fixture.result[1]}:${fixture.result[0]}`;
    return h('div', { class: 'autosim-row' },
      h('span', { class: `pill pill-${resultFor(fixture, game.userClubId)} pill-score` }, score),
      clubBadge(opponent, 22),
      h('span', { class: 'list-text' }, h('strong', {}, opponent.name), h('span', { class: 'muted small' }, compName(game, fixture.comp))));
  }));
}

function start() {
  const { game } = getSession();
  if (game.season.fixtures.some((f) => liveInProgress(f.id))) {
    run.reason = 'Спершу доіграй матч наживо.';
    paint();
    return;
  }
  Object.assign(run, { active: true, startDate: game.date, target: autosimTarget(game, run.mode), days: 0, feed: [], reason: null, action: null });
  paint();
  setTimeout(tick, DELAYS[run.speed]);
}

async function tick() {
  if (!run.active) return;
  if (!card?.isConnected) {
    await finish('Автосимуляцію призупинено: ти перейшов на інший екран.');
    return;
  }
  const { game } = getSession();
  try {
    const step = stepDay(game, { playUser: run.playUser && run.mode !== 'match' });
    run.days += 1;
    if (step.summary) run.feed.push({ fixtureId: step.fixture.id });
    const stop = stopReason(game, step);
    if (stop) {
      await finish(stop.text, stop.action);
      return;
    }
    if (run.days % SAVE_EVERY_DAYS === 0) await persist();
    paint();
    setTimeout(tick, DELAYS[run.speed]);
  } catch (error) {
    run.active = false;
    notifyError(error);
  }
}

function stopReason(game, step) {
  if (step.stop === 'match') return { text: 'Попереду твій матч.', action: { path: '/match', label: 'До матчу' } };
  if (step.stop === 'finished') return { text: 'Сезон завершено!', action: { path: '/season', label: 'Підсумки сезону' } };
  if (run.stopOnEvents && step.event) return { text: `Подія: ${step.event.title}.`, action: { path: '/inbox', label: 'Відкрити пошту' } };
  if (run.target && game.date >= run.target) return { text: `Готово: ${formatDateWithDay(game.date)}.`, action: null };
  return null;
}

async function finish(text, action = null) {
  run.active = false;
  run.reason = text;
  run.action = action;
  await persist();
  if (card?.isConnected) navigate('/calendar');
}
