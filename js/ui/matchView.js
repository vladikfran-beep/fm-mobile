// Live match screen and the post-match report.
import { h, notifyError, setChildren } from './dom.js';
import { clubBadge } from './theme.js';
import { shortName, compName, roundLabel, pensText, firstLegText } from './common.js';
import { compStrip, trophyCard } from './compBrand.js';
import { getSession, persist } from '../state.js';
import { navigate, replaceRoute } from '../router.js';
import { nextMatchDate, userFixtureOn, standings } from '../season/season.js';
import { advanceTo, playOtherMatches, matchSeed } from '../season/day.js';
import { createMatch, stepMinute, substitute, changeTactics, finishMatch, teamTalk } from '../engine/match.js';
import { TEAM_TALKS } from '../engine/setPieces.js';
import { conditionAt } from '../engine/strength.js';
import { POSITION_SHORT, matchRatingBand } from '../players.js';
import { renderMatchHub } from './matchHub.js';

const TICK_MS = 330;
const MENTALITY = [[2, 'Оборона'], [3, 'Баланс'], [4, 'Атака'], [5, 'Ва-банк']];
const PRESSING = [[2, 'Низький'], [3, 'Середній'], [4, 'Високий']];

let live = null;

export function liveInProgress(fixtureId) {
  return Boolean(live && live.fixtureId === fixtureId && live.state.minute > 0);
}

export function eventText(game, event) {
  const name = shortName(game.players[event.playerId]);
  const icons = { goal: '⚽', pensave: '🧤', penmiss: '❌', bigsave: '🧤', yellow: '🟨', red: '🟥', injury: '🚑', sub: '🔁' };
  const texts = {
    goal: () => `${name}${event.penalty ? ' (пен.)' : ''}${event.freeKick ? ' (штрафний)' : ''}${event.assistId ? ` · пас ${shortName(game.players[event.assistId])}` : ''}`,
    pensave: () => `${shortName(game.players[event.keeperId])} відбиває пенальті!`,
    penmiss: () => `${name} не реалізує пенальті`,
    bigsave: () => `Сейв: ${shortName(game.players[event.keeperId])}`,
    yellow: () => name,
    red: () => `${name}${event.second ? ' (друга жовта)' : ''}`,
    injury: () => `${name} травмувався`,
    sub: () => `${name} ↔ ${shortName(game.players[event.outId])}`,
  };
  return `${icons[event.type]} ${event.minute}' ${texts[event.type]()}`;
}

export function renderLive() {
  const { game } = getSession();
  const date = nextMatchDate(game);
  const fixture = date ? userFixtureOn(game, date) : null;
  if (!fixture) {
    replaceRoute('/match');
    return renderMatchHub();
  }
  if (!live || live.fixtureId !== fixture.id) {
    advanceTo(game, date);
    live = { fixtureId: fixture.id, state: createMatch(game, fixture, matchSeed(game, fixture)), speed: 1, paused: true, panel: 'events', timer: null, selected: null };
  }
  live.root = h('div', { class: 'live' });
  paint(game);
  return live.root;
}

function userSide(state, game) {
  return state.home.clubId === game.userClubId || state.home.clubId === game.userNationId ? state.home : state.away;
}

function paint(game) {
  const { state } = live;
  setChildren(live.root, ...[
    scoreboard(game, state),
    talkCard(game, state),
    controls(game),
    h('div', { class: 'chip-row' }, (isWide() ? [['events', 'Події й статистика'], ['team', 'Склад і тактика']] : [['events', 'Події'], ['stats', 'Статистика'], ['team', 'Склад і тактика']]).map(([id, label]) => h('button', {
      class: live.panel === id || (isWide() && id === 'events' && live.panel === 'stats') ? 'chip selected' : 'chip',
      onClick: () => { live.panel = id; if (id === 'team') pause(); paint(game); },
    }, label))),
    livePanels(game, state),
  ].flat(Infinity).filter(Boolean));
}

// On a wide screen events and statistics sit side by side.
const isWide = () => Boolean(window.matchMedia?.('(min-width: 900px)').matches);

function livePanels(game, state) {
  if (live.panel === 'team') return teamPanel(game, state);
  if (isWide()) return h('div', { class: 'live-columns' }, h('div', {}, eventsPanel(game, state)), h('div', {}, statsPanel(state)));
  return live.panel === 'events' ? eventsPanel(game, state) : statsPanel(state);
}

// PC: Space plays / pauses the live match.
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || !live?.root?.isConnected || ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)) return;
    event.preventDefault();
    const { game } = getSession();
    if (live.paused) play(game); else pause();
  });
}

// Repeating CSS animations keep their phase although the screen is redrawn
// every tick: the delay says how far into the cycle we already are.
const phase = (since, cycle) => `-${(Date.now() - since) % cycle}ms`;

function liveBadge(state) {
  if (state.finished) return h('span', { class: 'live-badge done' }, 'Кінець');
  if (live.paused) return h('span', { class: 'live-badge paused' }, state.minute === 0 ? 'Перед стартом' : state.minute === 45 ? 'Перерва' : 'Пауза');
  return h('span', { class: 'live-badge' }, h('span', { class: 'live-dot', style: { 'animation-delay': phase(0, 1200) } }), 'LIVE');
}

// A goal lights up the scoreboard in the scorer's colours for a moment.
function noteGoals(game, state) {
  const total = state.home.goals + state.away.goals;
  if (live.goalsSeen !== undefined && total > live.goalsSeen) {
    const goal = [...state.events].reverse().find((event) => event.type === 'goal');
    if (goal) live.flash = { side: goal.side, text: `${shortName(game.players[goal.playerId])} ${goal.minute}'`, start: Date.now() };
  }
  live.goalsSeen = total;
}

function goalBanner(game, state) {
  const flash = live.flash;
  if (!flash || Date.now() - flash.start > 2600) return null;
  const club = game.clubs[state[flash.side].clubId];
  return h('div', { class: 'goal-banner', style: { '--g1': club.colors[0], '--g2': club.colors[1], 'animation-delay': phase(flash.start, 100000) } },
    h('strong', {}, 'ГОЛ!'), h('span', {}, `⚽ ${flash.text} · ${club.name}`));
}

function scoreboard(game, state) {
  const home = game.clubs[state.home.clubId];
  const away = game.clubs[state.away.clubId];
  const status = state.finished ? 'Кінець' : state.minute === 45 && live.paused ? 'Перерва' : `${state.minute}'`;
  noteGoals(game, state);
  const banner = goalBanner(game, state);
  return h('section', { class: `card scoreboard${banner ? ` goal-${live.flash.side}` : ''}`, style: { '--home': home.colors[0], '--away': away.colors[0] } },
    compStrip(game, state.fixture.comp, `${compName(game, state.fixture.comp, false)} · ${roundLabel(state.fixture)}`, liveBadge(state)),
    firstLegText(game, state.fixture) ? h('p', { class: 'muted small center' }, firstLegText(game, state.fixture)) : null,
    h('div', { class: 'score-row' },
      h('div', { class: 'score-team' }, clubBadge(home, 44), h('span', {}, home.name)),
      h('div', { class: 'score-main' }, h('strong', {}, `${state.home.goals}:${state.away.goals}`), h('span', { class: 'minute' }, status)),
      h('div', { class: 'score-team' }, clubBadge(away, 44), h('span', {}, away.name)),
    ),
    banner,
  );
}

// Team talk before kick-off and at half-time (optional).
function talkCard(game, state) {
  const side = userSide(state, game);
  const moment = state.minute === 0 ? 'pre' : state.minute === 45 && live.paused ? 'half' : null;
  if (live.talkResult && (state.minute === 0 || state.minute === 45)) return h('p', { class: 'muted small center' }, `🗣️ ${live.talkResult}`);
  if (!moment || side.talks?.[moment]) return null;
  return h('section', { class: 'card' },
    h('h2', {}, moment === 'pre' ? '🗣️ Настанова перед матчем' : '🗣️ Настанова на перерві'),
    TEAM_TALKS[moment].map(([id, label]) => h('button', { class: 'btn btn-block answer-btn', onClick: () => {
      live.talkResult = teamTalk(state, game, side, moment, id);
      paint(game);
    } }, h('strong', {}, label))));
}

function controls(game) {
  return h('div', { class: 'live-controls', title: 'Пробіл — пауза / грати' },
    h('button', { class: 'btn btn-primary', onClick: () => (live.paused ? play(game) : pause()) }, live.paused ? '▶ Грати' : '⏸ Пауза'),
    h('button', { class: 'btn', onClick: () => { live.speed = live.speed === 4 ? 1 : live.speed * 2; if (!live.paused) restartTimer(game); paint(game); } }, `${live.speed}×`),
    h('button', { class: 'btn', onClick: () => toEnd(game) }, 'До кінця'),
  );
}

function eventsPanel(game, state) {
  const events = [...state.events].reverse();
  if (!events.length) return h('p', { class: 'muted center' }, state.minute ? 'Поки без пригод' : 'Натисни «Грати»');
  return h('section', { class: 'card card-flush feed' }, events.map((event) => h('div', { class: `feed-row feed-${event.side}` }, eventText(game, event))));
}

export function statsRows(home, away) {
  const extra = (key) => (home[key] !== undefined ? [home[key], away[key]] : null);
  const rows = [
    ['Володіння, %', home.possessionPct, away.possessionPct],
    ['xG', home.xg.toFixed(2), away.xg.toFixed(2)],
    ['Удари', home.shots, away.shots],
    ['У площину', home.onTarget, away.onTarget],
    ['Удари з штрафного майданчика', ...(extra('box') || [])],
    ['Удари з-за меж штрафного', ...(extra('outside') || [])],
    ['Гольові моменти', ...(extra('big') || [])],
    ['Точність передач, %', ...(extra('passPct') || [])],
    ['Сейви', ...(extra('saves') || [])],
    ['Кутові', ...(extra('corners') || [])],
    ['Фоли', ...(extra('fouls') || [])],
    ['Офсайди', ...(extra('offsides') || [])],
    ['Жовті', home.yellow, away.yellow],
    ['Червоні', home.red, away.red],
  ].filter((row) => row[1] !== undefined);
  return h('section', { class: 'card' }, rows.map(([label, a, b]) => {
    const total = Number(a) + Number(b) || 1;
    return h('div', { class: 'stat-line' },
      h('div', { class: 'stat-values' }, h('strong', {}, a), h('span', { class: 'muted small' }, label), h('strong', {}, b)),
      h('div', { class: 'stat-bar' }, h('span', { style: { '--share': `${(Number(a) / total) * 100}%` } })));
  }));
}

function statsPanel(state) {
  const share = state.minute ? state.home.stats.possession / state.minute : 0.5;
  return statsRows(
    { ...state.home.stats, possessionPct: Math.round(share * 100) },
    { ...state.away.stats, possessionPct: 100 - Math.round(share * 100) },
  );
}

function teamPanel(game, state) {
  const side = userSide(state, game);
  return [
    h('section', { class: 'card' },
      h('h2', {}, 'Тактика'),
      h('p', { class: 'muted small' }, 'Налаштування'),
      h('div', { class: 'chip-row' }, MENTALITY.map(([value, label]) => tacticChip(game, state, side, 'mentality', value, label))),
      h('p', { class: 'muted small' }, 'Пресинг'),
      h('div', { class: 'chip-row' }, PRESSING.map(([value, label]) => tacticChip(game, state, side, 'pressing', value, label))),
    ),
    h('section', { class: 'card card-flush' },
      h('h2', { class: 'card-title' }, `На полі · замін: ${side.subsLeft}`),
      side.pitch.map((entry) => pitchRow(game, state, side, entry)),
    ),
    live.selected ? benchList(game, state, side) : h('p', { class: 'muted small center' }, 'Торкнись гравця на полі, щоб замінити'),
  ];
}

function tacticChip(game, state, side, key, value, label) {
  return h('button', {
    class: side.tactics[key] === value ? 'chip selected' : 'chip',
    onClick: () => { changeTactics(state, game, side, { [key]: value }); paint(game); },
  }, label);
}

function pitchRow(game, state, side, entry) {
  const player = game.players[entry.id];
  const condition = Math.round(conditionAt(side, entry, state.minute));
  const s = side.ps[entry.id];
  const marks = `${side.captain === entry.id ? '©' : ''}${'⚽'.repeat(s.goals)}${s.yellow ? '🟨' : ''}`;
  return h('button', {
    class: live.selected === entry.id ? 'player-row selected' : 'player-row',
    onClick: () => { live.selected = live.selected === entry.id ? null : entry.id; paint(game); },
  },
  h('span', { class: 'pos-badge' }, POSITION_SHORT[entry.pos]),
  h('span', { class: 'player-main' }, h('strong', {}, `${player.name} ${marks}`), h('span', { class: 'muted small' }, `Сили: ${condition}%`)),
  h('span', { class: `cond-dot ${condition >= 75 ? 'r-top' : condition >= 60 ? 'r-mid' : 'r-low'}` }));
}

function benchList(game, state, side) {
  if (side.subsLeft === 0) return h('p', { class: 'muted center' }, 'Заміни закінчились');
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Хто виходить'),
    side.bench.map((id) => {
      const player = game.players[id];
      return h('button', {
        class: 'player-row',
        onClick: () => { substitute(state, game, side, live.selected, id); live.selected = null; paint(game); },
      }, h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]), h('span', { class: 'player-main' }, h('strong', {}, player.name)));
    }));
}

function play(game) {
  live.paused = false;
  restartTimer(game);
  paint(game);
}

function pause() {
  live.paused = true;
  clearInterval(live.timer);
  live.timer = null;
  if (live.root && live.root.isConnected) paint(getSession().game);
}

function restartTimer(game) {
  clearInterval(live.timer);
  live.timer = setInterval(() => tick(game), TICK_MS / live.speed);
}

function tick(game) {
  if (live) live.talkResult = null;
  if (!live || !live.root.isConnected) {
    if (live) { clearInterval(live.timer); live.timer = null; live.paused = true; }
    return;
  }
  stepMinute(live.state, game);
  if (live.state.finished) return complete(game);
  if (live.state.minute === 45) return pause();
  paint(game);
}

function toEnd(game) {
  clearInterval(live.timer);
  live.state.autoUser = true;
  while (!live.state.finished) stepMinute(live.state, game);
  complete(game);
}

async function complete(game) {
  clearInterval(live.timer);
  const { state } = live;
  live = null;
  try {
    game.lastMatch = finishMatch(game, state);
    playOtherMatches(game, state.fixture.date);
    await persist();
    navigate('/summary');
  } catch (error) {
    notifyError(error);
  }
}

// Trophy won in this very match: a cup final, or the last league round with
// the user's club on top.
function celebration(game, summary) {
  const comp = game.competitions?.[summary.comp];
  const final = comp?.rounds[comp.rounds.length - 1];
  if (comp?.winner === game.userClubId && final?.ties.some((tie) => tie.fixtures.includes(summary.fixtureId))) {
    return trophyCard(game, comp.id, { clubId: comp.winner, runnerUpId: comp.runnerUp, celebrate: true });
  }
  const league = game.leagues[summary.comp];
  if (!league) return null;
  const ids = game.season.byComp[league.id] || [];
  const last = ids.every((id) => game.season.fixtures[id].result) && ids.includes(summary.fixtureId);
  const top = last && standings(game, league.id)[0].clubId === game.userClubId;
  return top ? trophyCard(game, league.id, { clubId: game.userClubId, title: 'Чемпіон', celebrate: true }) : null;
}

const userHomeIn = (game, summary) => summary.home === game.userClubId || summary.home === game.userNationId;

export function renderSummary() {
  const { game } = getSession();
  const summary = game.lastMatch;
  if (!summary) return renderMatchHub();
  const goals = summary.events.filter((event) => event.type === 'goal' || event.type === 'red' || event.type === 'pensave');
  const home = game.clubs[summary.home];
  const away = game.clubs[summary.away];
  return [
    celebration(game, summary),
    h('section', { class: 'card scoreboard', style: { '--home': home.colors[0], '--away': away.colors[0] } },
      compStrip(game, summary.comp, compName(game, summary.comp, false), h('span', { class: 'live-badge done' }, 'Кінець')),
      h('div', { class: 'score-row' },
        h('div', { class: 'score-team' }, clubBadge(home, 44), h('span', {}, home.name)),
        h('div', { class: 'score-main' }, h('strong', {}, `${summary.score[0]}:${summary.score[1]}`),
          h('span', { class: 'minute' }, summary.pens ? pensText(summary) : 'Кінець')),
        h('div', { class: 'score-team' }, clubBadge(away, 44), h('span', {}, away.name)),
      ),
      tieOutcome(game, summary),
      goals.length ? h('div', { class: 'feed' }, goals.map((event) => h('div', { class: `feed-row feed-${event.side}` }, eventText(game, event)))) : null,
    ),
    statsRows(
      { ...summary.stats.home, possessionPct: summary.stats.home.possession },
      { ...summary.stats.away, possessionPct: summary.stats.away.possession },
    ),
    ratingsCard(game, summary, userHomeIn(game, summary) ? 'home' : 'away', 'Оцінки: твоя команда'),
    ratingsCard(game, summary, userHomeIn(game, summary) ? 'away' : 'home', 'Оцінки: суперник'),
    h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate('/results') }, 'Результати туру'),
  ];
}

// Who goes through after the deciding match of a knockout tie.
function tieOutcome(game, summary) {
  const fixture = game.season.fixtures[summary.fixtureId];
  if (!fixture || fixture.comp !== summary.comp || fixture.date !== summary.date || !fixture.tie || fixture.tie.leg !== fixture.tie.legs) return null;
  const tie = game.competitions[fixture.comp]?.rounds[fixture.tie.round]?.ties[fixture.tie.index];
  if (!tie?.winner) return null;
  const won = tie.winner === game.userClubId;
  const involved = tie.a === game.userClubId || tie.b === game.userClubId;
  const text = fixture.round === 'Фінал' ? `Трофей виграє ${game.clubs[tie.winner].name}` : `Далі проходить ${game.clubs[tie.winner].name}`;
  return h('p', { class: `center small ${involved ? (won ? 'text-good' : 'text-bad') : ''}` }, `${firstLegText(game, fixture) ? `${firstLegText(game, fixture)}. ` : ''}${text}`);
}

function ratingsCard(game, summary, side, title) {
  const players = Object.values(summary.players).filter((p) => p.side === side).sort((a, b) => b.rating - a.rating);
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, title),
    players.map((p) => h('button', { class: 'player-row', onClick: () => navigate(`/player/${p.id}`) },
      h('span', { class: 'pos-badge' }, POSITION_SHORT[p.pos]),
      h('span', { class: 'player-main' },
        h('strong', {}, `${game.players[p.id].name}${p.id === summary.motm ? ' ⭐' : ''}`),
        h('span', { class: 'muted small' }, `${p.minutes}' · вдалих дій ${p.success}%${p.goals ? ` · голи ${p.goals}` : ''}${p.assists ? ` · асисти ${p.assists}` : ''}`)),
      h('span', { class: `rating ${matchRatingBand(p.rating)}` }, p.rating.toFixed(1)))));
}
