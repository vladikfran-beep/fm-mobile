// Squad tab sections: lineup on the pitch, tactics and training.
import { h, notifyError, setChildren } from './dom.js';
import { getSession, persist, userClub, clubPlayers } from '../state.js';
import { navigate } from '../router.js';
import { FORMATION_IDS, isCustomFormation, formationName } from '../engine/formations.js';
import { autoLineup, bestFormation } from '../engine/lineup.js';
import { TRAINING_FOCUS, INTENSITY, trainingSettings } from '../training.js';
import { stars } from './stars.js';
import { staffStars } from '../staff.js';
import { renderSquad, renderSquadStats, renderContracts } from './squad.js';
import { renderLoans } from './loans.js';
import { renderLineup } from './lineup.js';

const SECTIONS = [['', 'Гравці'], ['stats', 'Статистика'], ['contracts', 'Контракти'], ['loans', 'Оренди'], ['lineup', 'На матч'], ['tactics', 'Тактика'], ['training', 'Тренування']];

const SLIDERS = [
  ['mentality', 'Налаштування', ['Глуха оборона', 'Оборона', 'Баланс', 'Атака', 'Ва-банк']],
  ['pressing', 'Пресинг', ['Дуже низький', 'Низький', 'Середній', 'Високий', 'Тотальний']],
  ['tempo', 'Темп', ['Повільний', 'Спокійний', 'Звичайний', 'Швидкий', 'Шалений']],
  ['width', 'Ширина атак', ['Дуже вузько', 'Вузько', 'Звичайно', 'Широко', 'Дуже широко']],
];

const save = () => persist().catch(notifyError);

export function renderSquadTab(section = '') {
  const content = { stats: renderSquadStats, contracts: renderContracts, loans: renderLoans, lineup: renderLineup, tactics: renderTactics, training: renderTraining }[section] || renderSquad;
  return [
    h('div', { class: 'chip-row' }, SECTIONS.map(([id, label]) => h('button', {
      class: (section || '') === id ? 'chip selected' : 'chip',
      onClick: () => navigate(id ? `/squad/${id}` : '/squad'),
    }, label))),
    content(),
  ];
}

// The assistant's advice: the formation in which the best players fit.
function suggestion(game, club, paint) {
  const best = bestFormation(clubPlayers(game, club.id), club.tactics.formation);
  if (best === club.tactics.formation) return h('p', { class: 'muted small' }, 'Асистент: ця схема найкраще підходить твоєму складу.');
  return h('button', { class: 'btn btn-block', onClick: () => changeFormation(game, club, best, paint) }, `Асистент радить ${best} — застосувати`);
}

function renderTactics() {
  const { game } = getSession();
  const club = userClub(game);
  const root = h('div', {});
  const paint = () => setChildren(root,
    h('section', { class: 'card' },
      h('h2', {}, 'Схема'),
      h('div', { class: 'chip-row' }, FORMATION_IDS.map((id) => h('button', {
        class: club.tactics.formation === id ? 'chip selected' : 'chip',
        onClick: () => changeFormation(game, club, id, paint),
      }, id)), isCustomFormation(club.tactics.formation) ? h('button', { class: 'chip selected' }, `Своя ${formationName(club.tactics.formation)}`) : null),
      h('p', { class: 'muted small' }, 'Свою схему складають на екрані «На матч»: перетягни гравця на вільну позицію на полі.'),
      suggestion(game, club, paint),
      h('p', { class: 'muted small' }, `Злагодженість: ${Math.round(club.familiarity ?? 70)}%. Нова схема знижує її, тренування й асистент з тактики піднімають.`),
      h('div', { class: 'stat-bar' }, h('span', { style: { '--share': `${Math.round(club.familiarity ?? 70)}%` } })),
    ),
    h('section', { class: 'card' }, SLIDERS.map(([key, label, names]) => [
      h('p', { class: 'muted small slider-label' }, `${label}: ${names[club.tactics[key] - 1]}`),
      h('div', { class: 'scale' }, names.map((name, index) => h('button', {
        class: club.tactics[key] === index + 1 ? 'scale-step selected' : 'scale-step',
        'aria-label': `${label}: ${name}`,
        onClick: () => { club.tactics[key] = index + 1; save(); paint(); },
      }, index + 1))),
    ])),
  );
  paint();
  return root;
}

function changeFormation(game, club, formation, paint) {
  if (club.tactics.formation === formation) return;
  club.tactics.formation = formation;
  club.familiarity = Math.max(30, (club.familiarity ?? 70) - 25);
  club.lineup = autoLineup(clubPlayers(game, club.id), formation);
  save();
  paint();
}

function renderTraining() {
  const { game } = getSession();
  const club = userClub(game);
  club.training = trainingSettings(club);
  const root = h('div', {});
  const paint = () => setChildren(root,
    h('section', { class: 'card' },
      h('h2', {}, 'Фокус тижня'),
      h('div', { class: 'chip-row' }, TRAINING_FOCUS.map((focus) => h('button', {
        class: club.training.focus === focus.id ? 'chip selected' : 'chip',
        onClick: () => { club.training.focus = focus.id; save(); paint(); },
      }, focus.label))),
      h('p', { class: 'muted small' }, 'Фокус визначає, які атрибути ростуть. «Відпочинок» зупиняє ріст, зате команда швидше відновлюється.'),
      h('h2', { class: 'section-title' }, 'Навантаження'),
      h('div', { class: 'chip-row' }, INTENSITY.map((item) => h('button', {
        class: club.training.intensity === item.id ? 'chip selected' : 'chip',
        onClick: () => { club.training.intensity = item.id; save(); paint(); },
      }, item.label))),
      h('p', { class: 'muted small' }, 'Важка: ріст швидший, але сили відновлюються повільніше і травм більше.'),
    ),
    h('section', { class: 'card info-list' },
      h('h2', { class: 'card-heading' }, 'Хто тренує'),
      coachRow('Ти (тренування)', game.manager.stars.training),
      coachRow('Тренер атаки', staffStars(game, club.id, 'attack')),
      coachRow('Тренер захисту', staffStars(game, club.id, 'defense')),
      coachRow('Тренер воротарів', staffStars(game, club.id, 'gk')),
      coachRow('Молодіжний тренер', staffStars(game, club.id, 'youth')),
      h('button', { class: 'btn btn-block', onClick: () => navigate('/staff') }, 'Персонал'),
    ),
  );
  paint();
  return root;
}

function coachRow(label, value) {
  return h('div', { class: 'info-row' }, h('span', { class: 'muted' }, label), stars(value));
}
