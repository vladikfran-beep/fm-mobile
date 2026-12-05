// Player card «Розвиток»: growth this season and what drives it, the
// individual attribute plan and position retraining (own players).
import { h, infoRow, toast } from './dom.js';
import { stars } from './stars.js';
import { persist } from '../state.js';
import { overall, attributeNames, POSITION_NAMES } from '../players.js';
import { growthFactors, expectedSeasonGrowth, minutesShare, retrainOptions, startRetrain, positionsText, COACH_FOR } from '../development.js';
import { trainingQuality, youthQuality } from '../staff.js';

export function growthText(player) {
  const diff = overall(player) - (player.seasonOvr ?? overall(player));
  if (!diff) return null;
  return h('span', { class: diff > 0 ? 'growth-up' : 'growth-down' }, diff > 0 ? `▲${diff}` : `▼${-diff}`);
}

export function growthSection(game, player, paint, potentialStars) {
  const own = player.clubId === game.userClubId;
  const club = player.clubId ? game.clubs[player.clubId] : null;
  return [
    summaryCard(game, player, club, own, potentialStars),
    own ? planCard(player, paint) : null,
    own ? positionsCard(player, paint) : null,
  ];
}

function ageStage(age) {
  if (age <= 21) return 'пік розвитку';
  if (age <= 23) return 'ще швидко росте';
  if (age <= 28) return 'повільний ріст';
  if (age === 29) return 'стабільний';
  return 'спад з віком';
}

function summaryCard(game, player, club, own, potentialStars) {
  const year = game.season.startYear;
  const start = player.seasonOvr ?? overall(player);
  if (!club) return h('section', { class: 'card info-list' }, infoRow('Рейтинг', `${overall(player)}`), infoRow('Потенціал', stars(potentialStars)));
  const f = growthFactors(game, club, player, year);
  const expected = expectedSeasonGrowth(f);
  const share = Math.round(minutesShare(club, player) * 100);
  return h('section', { class: 'card info-list' },
    h('h2', {}, 'Розвиток'),
    infoRow('Початок сезону → зараз', h('span', {}, `${start} → ${overall(player)} `, growthText(player))),
    infoRow('Потенціал', stars(potentialStars)),
    own ? infoRow('Темп (за сезон)', expected > 0 ? `≈ +${expected}` : expected < 0 ? `≈ ${expected}` : 'без змін') : null,
    infoRow('Вік', `${f.age} р. · ${ageStage(f.age)}`),
    infoRow('Ігровий час', f.age <= 21 && share < 30 ? `${share}% хв · грає за резерв` : `${share}% хв`),
    own ? infoRow('Тренер', stars(Math.round(trainingQuality(game, club.id, COACH_FOR[player.pos])))) : null,
    own && f.age <= 21 ? infoRow('Академія', stars(Math.round(youthQuality(game, club.id)))) : null,
    h('p', { class: 'muted small' }, 'Молоді гравці ростуть і без основи — у резерві та на тренуваннях. Ігровий час, сильні тренери, академія та індивідуальний план прискорюють ріст.'));
}

function planCard(player, paint) {
  const names = attributeNames(player);
  const set = async (focus) => { player.focus = focus; await persist(); paint(); };
  return h('section', { class: 'card' },
    h('h2', {}, 'Індивідуальний план'),
    h('p', { class: 'muted small' }, player.focus == null
      ? 'Ріст розподіляється за позицією. Обери атрибут — більшість прогресу піде в нього, а темп зросте на 10%.'
      : `Фокус: ${names[player.focus]}. Більшість прогресу йде в цей атрибут.`),
    h('div', { class: 'chip-row' },
      h('button', { class: player.focus == null ? 'chip selected' : 'chip', onClick: () => set(null) }, 'Авто'),
      names.map((name, index) => h('button', { class: player.focus === index ? 'chip selected' : 'chip', onClick: () => set(index) }, name))));
}

function positionsCard(player, paint) {
  const options = retrainOptions(player);
  const retrain = player.retrain;
  const content = retrain
    ? [h('p', {}, `Перекваліфікація: ${POSITION_NAMES[retrain.pos]} — ${Math.round(retrain.pct)}%`),
      h('div', { class: 'stat-bar' }, h('span', { style: { '--share': `${Math.round(retrain.pct)}%` } })),
      h('button', { class: 'btn btn-block btn-danger', onClick: async () => { player.retrain = null; await persist(); paint(); } }, 'Скасувати')]
    : options.length ? retrainPicker(player, options, paint) : [h('p', { class: 'muted small' }, 'Воротар грає лише у воротах.')];
  return h('section', { class: 'card' },
    h('h2', {}, 'Позиції'),
    h('p', {}, positionsText(player)),
    ...content);
}

function retrainPicker(player, options, paint) {
  const select = h('select', { class: 'select', 'aria-label': 'Нова позиція' }, options.map((pos) => h('option', { value: pos }, POSITION_NAMES[pos])));
  return [
    h('p', { class: 'muted small' }, 'Гравець вчиться новій позиції 2–5 місяців (молоді швидше). Вивчена позиція — гра там майже без втрат.'),
    select,
    h('button', { class: 'btn btn-block', onClick: async () => { startRetrain(player, select.value); await persist(); toast('Перекваліфікацію розпочато'); paint(); } }, 'Почати перекваліфікацію'),
  ];
}

