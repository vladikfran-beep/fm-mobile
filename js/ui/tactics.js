// Squad tab sections: lineup on the pitch, tactics and training.
import { h, notifyError, setChildren } from './dom.js';
import { getSession, persist, userClub, clubPlayers } from '../state.js';
import { navigate } from '../router.js';
import { FORMATION_IDS, slotCoordinates, playerFit } from '../engine/formations.js';
import { repairLineup, autoLineup, isAvailable, slotRating, BENCH_SIZE, bestFormation } from '../engine/lineup.js';
import { POSITION_SHORT, overall, ratingBand } from '../players.js';
import { TRAINING_FOCUS, INTENSITY, trainingSettings } from '../training.js';
import { stars } from './stars.js';
import { staffStars } from '../staff.js';
import { shortName } from './common.js';
import { captainOf, leadershipText, freeKickSkill } from '../engine/setPieces.js';
import { renderSquad, renderSquadStats, renderContracts } from './squad.js';
import { renderLoans } from './loans.js';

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

function renderLineup() {
  const { game } = getSession();
  const club = userClub(game);
  const players = clubPlayers(game, club.id);
  club.lineup = repairLineup(club.lineup, club.tactics.formation, players);
  const ui = { selected: null };
  const root = h('div', {});
  const paint = () => setChildren(root, ...lineupView(game, club, players, ui, paint).flat(Infinity).filter(Boolean));
  paint();
  return root;
}

const YOUTH_CHANCE = ['Лише за рейтингом', 'У кубках', 'Кубки й ліга'];

// How often the assistant gives minutes to players aged 21 and under.
function youthChance(club, paint) {
  const level = club.youthChance ?? 0;
  return h('div', {},
    h('p', { class: 'muted small slider-label' }, `Шанс молоді (до 21 р.): ${YOUTH_CHANCE[level]}`),
    h('div', { class: 'scale scale-3' }, YOUTH_CHANCE.map((name, index) => h('button', {
      class: level === index ? 'scale-step selected' : 'scale-step', 'aria-label': `Шанс молоді: ${name}`,
      onClick: () => { club.youthChance = index; save(); paint(); },
    }, index + 1))),
    h('p', { class: 'muted small' }, club.autoPick ? 'Молоді з ігровим часом ростуть швидше.' : 'Працює, коли склад обирає асистент.'));
}

function lineupView(game, club, players, ui, paint) {
  const slots = slotCoordinates(club.tactics.formation);
  const select = (kind, index) => { ui.selected = ui.selected && ui.selected.kind === kind && ui.selected.index === index ? null : { kind, index }; paint(); };
  const toggleAuto = () => { club.autoPick = !club.autoPick; if (club.autoPick) club.lineup = autoLineup(players, club.tactics.formation); save(); paint(); };
  return [
    h('button', { class: club.autoPick ? 'btn btn-block btn-primary' : 'btn btn-block', 'aria-pressed': String(Boolean(club.autoPick)), onClick: toggleAuto },
      club.autoPick ? 'Асистент обирає склад на матч: увімк.' : 'Асистент обирає склад на матч: вимк.'),
    h('p', { class: 'muted small' }, club.autoPick
      ? 'Перед кожним матчем асистент ставить найсвіжіших і найкращих. Зміниш склад вручну — режим вимкнеться.'
      : `Схема ${club.tactics.formation}. Торкнись позиції, щоб поставити іншого гравця.`),
    youthChance(club, paint),
    h('div', { class: 'pitch' }, slots.map((slot, index) => slotButton(game, club.lineup.xi[index], slot.pos, {
      style: { left: `${slot.x}%`, bottom: `${slot.y}%` },
      selected: ui.selected?.kind === 'xi' && ui.selected.index === index,
      onClick: () => select('xi', index),
    }))),
    h('h2', { class: 'section-title' }, 'Запасні'),
    h('div', { class: 'bench' }, Array.from({ length: BENCH_SIZE }, (_, index) => slotButton(game, club.lineup.bench[index], null, {
      selected: ui.selected?.kind === 'bench' && ui.selected.index === index,
      onClick: () => select('bench', index),
    }))),
    ui.selected ? candidateList(game, club, players, ui, paint, slots) : null,
    h('button', { class: 'btn btn-block', onClick: () => { club.lineup = autoLineup(players, club.tactics.formation); ui.selected = null; save(); paint(); } }, 'Підібрати автоматично'),
    leadersCard(game, club, players, paint),
  ];
}

// Captain and set-piece takers ("Авто" = the best available).
function leadersCard(game, club, players, paint) {
  const xi = club.lineup?.xi || [];
  const captain = captainOf(game, club, [...xi]);
  const choose = (label, value, onChange, list) => h('label', { class: 'field' }, h('span', { class: 'muted small' }, label),
    h('select', { class: 'select', 'aria-label': label, onChange: (event) => { onChange(event.target.value || null); save(); paint(); } },
      h('option', { value: '' }, 'Авто'),
      list.map((p) => h('option', { value: p.id, selected: p.id === value }, `${p.name} (${POSITION_SHORT[p.pos]})`))));
  const outfield = [...players].filter((p) => p.pos !== 'GK').sort((a, b) => overall(b) - overall(a));
  const setPieces = club.setPieces || {};
  const setKey = (key) => (id) => { club.setPieces = { ...setPieces, [key]: id }; };
  return h('section', { class: 'card' },
    h('h2', {}, 'Капітан і стандарти'),
    choose('Капітан', club.captain, (id) => { club.captain = id; }, [...players].sort((a, b) => overall(b) - overall(a))),
    captain ? h('p', { class: 'muted small' }, `Зараз з пов\'язкою: ${game.players[captain].name} · лідерство ${leadershipText(game, captain)}. Досвідчений капітан додає команді до +1%.`) : null,
    choose('Пенальті', setPieces.pen, setKey('pen'), [...outfield].sort((a, b) => b.attrs[1] - a.attrs[1])),
    choose('Штрафні', setPieces.fk, setKey('fk'), [...outfield].sort((a, b) => freeKickSkill(b.attrs) - freeKickSkill(a.attrs))),
    h('p', { class: 'muted small' }, 'Якщо обраного гравця немає на полі, б\'є найкращий з тих, хто грає.'));
}

function slotButton(game, playerId, pos, { style, selected, onClick }) {
  const player = playerId ? game.players[playerId] : null;
  const rating = player ? Math.round(pos ? slotRating(player, pos) : overall(player)) : '';
  const warn = player && player.pos !== pos && pos && playerFit(player, pos) < 0.98;
  return h('button', { class: `slot${pos ? ' on-pitch' : ''}${selected ? ' selected' : ''}`, style, onClick },
    h('span', { class: 'slot-pos' }, pos ? POSITION_SHORT[pos] : player ? POSITION_SHORT[player.pos] : '—'),
    h('span', { class: 'slot-name' }, player ? shortName(player) : 'Порожньо'),
    player ? h('span', { class: `slot-rating ${warn ? 'r-low' : ratingBand(rating)}` }, rating) : null,
  );
}

function candidateList(game, club, players, ui, paint, slots) {
  const pos = ui.selected.kind === 'xi' ? slots[ui.selected.index].pos : null;
  const sorted = [...players].sort((a, b) => (pos ? slotRating(b, pos) - slotRating(a, pos) : overall(b) - overall(a)));
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, pos ? `Хто грає: ${POSITION_SHORT[pos]}` : 'Хто на лаві'),
    sorted.map((player) => {
      const where = club.lineup.xi.includes(player.id) ? 'в основі' : club.lineup.bench.includes(player.id) ? 'на лаві' : '';
      const status = player.injury ? `🚑 ${player.injury.days} дн.` : player.susp > 0 ? '🟥 дискв.' : `Сили ${Math.round(player.condition ?? 100)}%`;
      const rating = Math.round(pos ? slotRating(player, pos) : overall(player));
      return h('button', {
        class: 'player-row', disabled: !isAvailable(player),
        onClick: () => { assign(club.lineup, ui.selected, player.id); club.autoPick = false; ui.selected = null; save(); paint(); },
      },
      h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]),
      h('span', { class: 'player-main' }, h('strong', {}, player.name), h('span', { class: 'muted small' }, [status, where].filter(Boolean).join(' · '))),
      h('span', { class: `rating ${ratingBand(rating)}` }, rating));
    }));
}

// Puts a player into the selected slot; whoever was there takes his old place.
function assign(lineup, target, playerId) {
  const list = target.kind === 'xi' ? lineup.xi : lineup.bench;
  const displaced = list[target.index] || null;
  const fromXi = lineup.xi.indexOf(playerId);
  const fromBench = lineup.bench.indexOf(playerId);
  list[target.index] = playerId;
  if (fromXi >= 0 && !(target.kind === 'xi' && fromXi === target.index)) lineup.xi[fromXi] = displaced;
  else if (fromBench >= 0 && !(target.kind === 'bench' && fromBench === target.index)) lineup.bench[fromBench] = displaced;
  lineup.bench = lineup.bench.filter(Boolean);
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
      }, id))),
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
