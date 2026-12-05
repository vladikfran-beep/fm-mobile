// Competition identity on screen: the band on league and cup pages (with the
// season's story so far), the broadcast strip on match screens and the
// trophy card for winners, all in the competition's own colours.
import { h } from './dom.js';
import { clubBadge } from './theme.js';
import { compEmblem } from './emblems.js';
import { compLine, shortName } from './common.js';
import { brandOf } from '../../data/brands.js';
import { COUNTRY_BY_ID } from '../../data/index.js';
import { standings, topScorers } from '../season/season.js';
import { formatDate } from '../season/dates.js';

const brandVars = (brand) => ({ '--c1': brand.colors[0], '--c2': brand.colors[1] });

function stat(label, ...value) {
  return h('div', { class: 'comp-stat' }, h('span', { class: 'comp-stat-label' }, label), h('span', { class: 'comp-stat-value' }, ...value));
}

function progressBar(label, done, total) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return h('div', { class: 'comp-progress' },
    h('div', { class: 'comp-progress-label small' }, h('span', {}, label), h('span', {}, `${pct}%`)),
    h('div', { class: 'comp-progress-bar' }, h('span', { style: { width: `${pct}%` } })));
}

function leagueProgress(game, leagueId) {
  const fixtures = (game.season.byComp[leagueId] || []).map((id) => game.season.fixtures[id]).filter((f) => typeof f.round === 'number');
  const total = fixtures.reduce((max, f) => Math.max(max, f.round), 0);
  const played = fixtures.filter((f) => f.result).reduce((max, f) => Math.max(max, f.round), 0);
  return { total, played, done: fixtures.length > 0 && fixtures.every((f) => f.result) };
}

// Before the first round: the favourite, the field and the start date.
function preseason(game, leagueId, progress) {
  const league = game.leagues[leagueId];
  const favourite = league.clubIds.map((id) => game.clubs[id]).sort((a, b) => b.level - a.level)[0];
  const first = (game.season.byComp[leagueId] || []).map((id) => game.season.fixtures[id]).sort((a, b) => a.date.localeCompare(b.date))[0];
  return [
    h('div', { class: 'comp-stats' },
      stat('Фаворит', clubBadge(favourite, 20), h('span', {}, favourite.name)),
      stat('Клубів', h('span', {}, `${league.clubIds.length}`)),
      first ? stat('Старт', h('span', {}, formatDate(first.date))) : null),
    progressBar(`${progress.total} турів попереду`, 0, progress.total),
  ];
}

function leagueStory(game, leagueId) {
  const progress = leagueProgress(game, leagueId);
  if (!progress.played) return preseason(game, leagueId, progress);
  const rows = standings(game, leagueId);
  const leader = game.clubs[rows[0].clubId];
  const scorer = topScorers(game, leagueId, 1)[0];
  const mine = rows.findIndex((row) => row.clubId === game.userClubId);
  return [
    h('div', { class: 'comp-stats' },
      stat(progress.done ? '🏆 Чемпіон' : 'Лідер', clubBadge(leader, 20), h('span', {}, `${leader.name} · ${rows[0].pts}`)),
      scorer ? stat('Бомбардир', h('span', {}, `⚽ ${shortName(scorer)} · ${scorer.stats.lgGoals}`)) : stat('Бомбардир', '—'),
      mine >= 0 ? stat('Ти', h('span', {}, `${mine + 1}-е місце · ${rows[mine].pts} оч.`)) : null),
    progressBar(`Тур ${progress.played} з ${progress.total}`, progress.played, progress.total),
  ];
}

function cupAlive(comp) {
  if (comp.kind === 'europe' && comp.stage === 'league') return comp.clubs.length;
  const round = comp.rounds[comp.rounds.length - 1];
  if (!round) return 0;
  const open = round.ties.filter((tie) => !tie.winner).length;
  // Clubs waiting for the next round: cup byes, or the UEFA top eight.
  const waiting = comp.rounds.length === 1 ? (comp.byes?.length || comp.top8?.length || 0) : 0;
  return open * 2 + (round.ties.length - open) + waiting;
}

function userCupStatus(game, comp) {
  const me = game.userClubId;
  if (comp.winner === me) return 'Володар! 🏆';
  for (const round of comp.rounds) {
    if (round.ties.some((tie) => (tie.a === me || tie.b === me) && tie.winner && tie.winner !== me)) return `Вибув · ${round.name}`;
  }
  const inKnockout = comp.rounds.some((round) => round.ties.some((tie) => tie.a === me || tie.b === me));
  if (inKnockout || comp.byes?.includes(me) || comp.top8?.includes(me)) return 'У грі';
  if (!comp.clubs?.includes(me)) return null;
  return comp.kind === 'europe' && comp.stage !== 'league' ? 'Вибув · загальний етап' : 'У грі';
}

function cupStory(game, comp) {
  const stage = comp.winner ? 'Завершено' : comp.kind === 'europe' && comp.stage === 'league' ? 'Загальний етап' : comp.rounds[comp.rounds.length - 1]?.name || '—';
  const status = comp.winner === game.userClubId ? null : userCupStatus(game, comp);
  const winner = comp.winner ? game.clubs[comp.winner] : null;
  const rounds = comp.dates?.length || 0;
  const done = comp.rounds.filter((round) => round.ties.every((tie) => tie.winner)).length;
  return [
    h('div', { class: 'comp-stats' },
      winner ? stat('🏆 Володар', clubBadge(winner, 20), h('span', {}, winner.name)) : stat('Стадія', h('span', {}, stage)),
      winner ? null : stat('Ще в грі', h('span', {}, `${cupAlive(comp)} клубів`)),
      status ? stat('Ти', h('span', {}, status)) : null),
    rounds && comp.kind !== 'europe' ? progressBar(`Раунд ${Math.min(done + 1, rounds)} з ${rounds}`, done, rounds) : null,
  ];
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
  return h('section', { class: 'card comp-banner', style: brandVars(brand) },
    h('div', { class: 'comp-banner-head' },
      h('span', { class: 'comp-banner-mark' }, compEmblem(compId, 58, { invert: true, glint: true })),
      h('div', { class: 'comp-banner-text' },
        h('h2', {}, league ? league.name : comp.name),
        h('p', { class: 'small' }, `${where} · ${kind} · ${year}/${String(year + 1).slice(2)}`))),
    story(game, compId, league, comp));
}

// The band's numbers must never take the whole page down with them.
function story(game, compId, league, comp) {
  try {
    return league ? leagueStory(game, compId) : cupStory(game, comp);
  } catch (error) {
    console.warn('comp banner', compId, error);
    return null;
  }
}

// Broadcast-style strip at the top of a match card.
export function compStrip(game, comp, text, right = null) {
  const brand = brandOf(comp);
  if (!brand) return h('div', { class: 'comp-strip plain' }, compLine(game, comp, text), right);
  return h('div', { class: 'comp-strip', style: brandVars(brand) },
    compEmblem(comp, 20, { invert: true }), h('span', { class: 'comp-strip-text' }, text), right);
}

function confetti(colors) {
  return h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 28 }, (_, i) => h('i', {
    style: {
      '--x': `${(i * 37) % 100}%`, '--d': `${(i % 7) * 0.09}s`, '--r': `${(i % 2 ? 1 : -1) * (240 + i * 17)}deg`,
      '--c': colors[i % colors.length], '--fall': `${200 + (i * 29) % 140}px`,
    },
  })));
}

// Winner of a competition; `celebrate` throws confetti in its colours.
export function trophyCard(game, compId, { clubId, runnerUpId = null, title = 'Володар', celebrate = false }) {
  const brand = brandOf(compId);
  const club = game.clubs[clubId];
  const name = game.leagues[compId]?.name || game.competitions?.[compId]?.name || '';
  const style = brand ? brandVars(brand) : { '--c1': club.colors[0], '--c2': club.colors[1] };
  return h('section', { class: `card trophy-card${celebrate ? ' celebrate' : ''}`, style },
    celebrate ? confetti([style['--c2'], '#ffffff', club.colors[0], club.colors[1]]) : null,
    brand ? compEmblem(compId, 76, { invert: true, glint: true }) : null,
    h('p', { class: 'trophy-title' }, `${title} · ${name}`),
    h('div', { class: 'trophy-club' }, clubBadge(club, 56), h('strong', {}, club.name)),
    runnerUpId ? h('p', { class: 'small trophy-runner' }, `Фіналіст: ${game.clubs[runnerUpId].name}`) : null);
}
