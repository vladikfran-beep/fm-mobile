// Match tab: next fixture, play live or quick, and the results of a day.
import { h, notifyError } from './dom.js';
import { clubBadge } from './theme.js';
import { stars } from './stars.js';
import { compName, formPills, fixtureRow, roundLabel, firstLegText } from './common.js';
import { getSession, persist } from '../state.js';
import { navigate } from '../router.js';
import { nextMatchDate, userFixtureOn, fixturesOn } from '../season/season.js';
import { advanceTo, playOtherMatches, matchSeed } from '../season/day.js';
import { formatDateWithDay } from '../season/dates.js';
import { simulateMatch } from '../engine/match.js';
import { ratingToHalfStars } from '../players.js';
import { liveInProgress } from './matchView.js';

export function renderMatchHub() {
  const { game } = getSession();
  const date = game.season.finished ? null : nextMatchDate(game);
  const fixture = date ? userFixtureOn(game, date) : null;
  return [
    game.season.finished ? seasonOverCard(game) : fixture ? nextMatchCard(game, fixture) : restDayCard(game, date),
    game.lastMatch ? h('button', { class: 'btn btn-block', onClick: () => navigate('/summary') }, 'Звіт про останній матч') : null,
    game.lastDay ? h('button', { class: 'btn btn-block', onClick: () => navigate('/results') }, 'Результати останнього туру') : null,
  ];
}

function seasonOverCard(game) {
  return h('section', { class: 'card empty' },
    h('h2', {}, 'Сезон завершено'),
    h('p', { class: 'muted' }, 'Підсумки, контракти, пропозиції роботи та старт нового сезону.'),
    h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate('/season') }, 'Підсумки сезону'),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/table') }, 'До таблиці'),
  );
}

function teamBlock(game, clubId) {
  const club = game.clubs[clubId];
  return h('div', { class: 'vs-team' },
    clubBadge(club, 56),
    h('strong', {}, club.name),
    stars(ratingToHalfStars(club.level), 'stars-sm'),
    formPills(club.recent),
  );
}

function nextMatchCard(game, fixture) {
  const userHome = fixture.home === game.userClubId;
  return h('section', { class: 'card next-match' },
    h('p', { class: 'muted small center' }, `${compName(game, fixture.comp)} · ${roundLabel(fixture)}`),
    h('p', { class: 'center' }, formatDateWithDay(fixture.date)),
    h('div', { class: 'vs-row' }, teamBlock(game, fixture.home), h('span', { class: 'vs' }, 'vs'), teamBlock(game, fixture.away)),
    h('p', { class: 'muted small center' }, fixture.neutral ? 'Нейтральне поле' : userHome ? 'Вдома' : 'На виїзді'),
    firstLegText(game, fixture) ? h('p', { class: 'small center' }, firstLegText(game, fixture)) : null,
    h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate('/live') }, liveInProgress(fixture.id) ? 'Повернутися до матчу' : 'Грати наживо'),
    h('button', { class: 'btn btn-block', onClick: (event) => quickPlay(event.currentTarget, fixture) }, 'Швидка симуляція'),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/calendar') }, 'Автосимуляція днів'),
  );
}

function restDayCard(game, date) {
  return h('section', { class: 'card' },
    h('h2', {}, 'Твій клуб не грає'),
    h('p', { class: 'muted' }, `Наступний ігровий день: ${formatDateWithDay(date)}`),
    h('button', { class: 'btn btn-primary btn-block', onClick: (event) => playDay(event.currentTarget, date) }, 'Продовжити'),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/calendar') }, 'Автосимуляція днів'),
  );
}

async function withBusy(button, work) {
  button.disabled = true;
  button.textContent = 'Граємо…';
  await new Promise((resolve) => setTimeout(resolve, 20));
  try {
    await work();
  } catch (error) {
    button.disabled = false;
    notifyError(error);
  }
}

function quickPlay(button, fixture) {
  withBusy(button, async () => {
    const { game } = getSession();
    advanceTo(game, fixture.date);
    game.lastMatch = simulateMatch(game, fixture, matchSeed(game, fixture));
    playOtherMatches(game, fixture.date);
    await persist();
    navigate('/summary');
  });
}

function playDay(button, date) {
  withBusy(button, async () => {
    const { game } = getSession();
    advanceTo(game, date);
    playOtherMatches(game, date);
    await persist();
    navigate('/results');
  });
}

// Results of the last played day, the user's league first.
export function renderResults() {
  const { game } = getSession();
  if (!game.lastDay) return renderMatchHub();
  const fixtures = fixturesOn(game, game.lastDay);
  const comps = [...new Set(fixtures.map((f) => f.comp))];
  const userLeague = game.clubs[game.userClubId].leagueId;
  const own = (comp) => comp === userLeague || fixtures.some((f) => f.comp === comp && (f.home === game.userClubId || f.away === game.userClubId));
  comps.sort((a, b) => Number(own(b)) - Number(own(a)));
  const root = h('div', {});
  const show = (comp) => root.replaceChildren(
    h('h1', { class: 'page-title' }, `Результати · ${formatDateWithDay(game.lastDay)}`),
    h('select', { class: 'select', onChange: (event) => show(event.target.value) },
      comps.map((id) => h('option', { value: id, selected: id === comp }, compName(game, id)))),
    h('section', { class: 'card card-flush' },
      fixtures.filter((f) => f.comp === comp).map((f) => fixtureRow(game, f, {
        highlight: f.home === game.userClubId || f.away === game.userClubId,
      }))),
    h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate('/match') }, 'Далі'),
  );
  show(comps[0]);
  return root;
}
