// Match tab: next fixture, play live or quick, and the results of a day.
import { h, notifyError, setChildren } from './dom.js';
import { clubBadge } from './theme.js';
import { stars } from './stars.js';
import { compName, formPills, fixtureRow, roundLabel, firstLegText } from './common.js';
import { compStrip } from './compBrand.js';
import { getSession, persist } from '../state.js';
import { navigate } from '../router.js';
import { nextMatchDate, userFixtureOn, fixturesOn } from '../season/season.js';
import { advanceTo, playOtherMatches, matchSeed } from '../season/day.js';
import { formatDateWithDay } from '../season/dates.js';
import { simulateMatch } from '../engine/match.js';
import { ratingToHalfStars } from '../players.js';
import { liveInProgress } from './matchView.js';
import { pressQuestion, answerPress } from '../press.js';

export function renderMatchHub() {
  const { game } = getSession();
  const date = game.season.finished ? null : nextMatchDate(game);
  const fixture = date ? userFixtureOn(game, date) : null;
  return [
    game.season.finished ? seasonOverCard(game) : fixture ? nextMatchCard(game, fixture) : restDayCard(game, date),
    fixture ? pressCard(game, fixture) : null,
    game.lastMatch ? h('button', { class: 'btn btn-block', onClick: () => navigate('/summary') }, 'Звіт про останній матч') : null,
    game.lastDay ? h('button', { class: 'btn btn-block', onClick: () => navigate('/results') }, 'Результати останнього туру') : null,
  ];
}

// Pre-match press conference for big matches (optional).
function pressCard(game, fixture) {
  if (game.press?.fixtureId === fixture.id) {
    const tone = { confident: 'впевнено', calm: 'спокійно', modest: 'скромно', demanding: 'вимогливо' }[game.press.tone];
    return h('p', { class: 'muted small center' }, `🎙️ Прес-конференція: ти відповів ${tone}.`);
  }
  const question = pressQuestion(game, fixture);
  if (!question) return null;
  const answer = async (id) => {
    answerPress(game, fixture, id);
    try { await persist(); } catch (error) { notifyError(error); }
    navigate('/match');
  };
  return h('section', { class: 'card' },
    h('h2', {}, '🎙️ Прес-конференція'),
    h('p', {}, question.text),
    question.answers.map((item) => h('button', { class: 'btn btn-block answer-btn', onClick: () => answer(item.id) },
      h('strong', {}, item.label), h('span', { class: 'muted small' }, moraleHint(item.morale, item.id)))),
    h('p', { class: 'muted small' }, 'Можна пропустити. Гучні слова преса оцінить після матчу.'));
}

function moraleHint(morale, tone) {
  const mood = morale > 0 ? `мораль +${morale}` : morale < 0 ? `мораль ${morale}` : 'мораль без змін';
  return tone === 'confident' ? `${mood} · ризик для репутації` : tone === 'modest' ? `${mood} · перемога надихне` : mood;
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
  const userHome = fixture.home === game.userClubId || fixture.home === game.userNationId;
  return h('section', { class: 'card next-match' },
    compStrip(game, fixture.comp, `${compName(game, fixture.comp, false)} · ${roundLabel(fixture)}`),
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
  const show = (comp) => setChildren(root,
    h('h1', { class: 'page-title' }, `Результати · ${formatDateWithDay(game.lastDay)}`),
    h('select', { class: 'select', onChange: (event) => show(event.target.value) },
      comps.map((id) => h('option', { value: id, selected: id === comp }, compName(game, id)))),
    h('section', { class: 'card card-flush' },
      fixtures.filter((f) => f.comp === comp).map((f) => fixtureRow(game, f, {
        highlight: [game.userClubId, game.userNationId].includes(f.home) || [game.userClubId, game.userNationId].includes(f.away),
      }))),
    h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate('/match') }, 'Далі'),
  );
  show(comps[0]);
  return root;
}
