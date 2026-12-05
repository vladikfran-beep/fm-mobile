// Squad → На матч: the XI on the pitch, the bench and everyone else.
// Tap a place to see who fits it best, tap another place to swap the two,
// or hold and drag a player (phone: hold a finger, PC: drag with the mouse).
// On a wide screen the bench, the other players and the settings sit to the
// right of the pitch; on a phone the choice of player opens from the bottom.
import { h, notifyError, setChildren } from './dom.js';
import { getSession, persist, userClub, clubPlayers } from '../state.js';
import { slotCoordinates, playerFit, SPOTS, SPOT_IDS, moveSpot, formationName, isCustomFormation } from '../engine/formations.js';
import { repairLineup, autoLineup, isAvailable, slotRating, BENCH_SIZE } from '../engine/lineup.js';
import { POSITION_SHORT, POSITIONS, overall, ratingBand } from '../players.js';
import { shortName, posBadge } from './common.js';
import { captainOf, leadershipText, freeKickSkill } from '../engine/setPieces.js';
import { draggable, dragJustEnded } from './drag.js';

const save = () => persist().catch(notifyError);
const YOUTH_CHANCE = ['Лише за рейтингом', 'У кубках', 'Кубки й ліга'];

export function renderLineup() {
  const { game } = getSession();
  const club = userClub(game);
  const players = clubPlayers(game, club.id);
  club.lineup = repairLineup(club.lineup, club.tactics.formation, players);
  const ui = { selected: null };
  const root = h('div', { class: 'lineup-screen' });
  const paint = () => {
    setChildren(root, ...lineupView(game, club, players, ui, paint).flat(Infinity).filter(Boolean));
    requestAnimationFrame(() => revealSelected(root));
  };
  paint();
  return root;
}

// Phone: the sheet covers the lower screen, so bring the chosen place above it.
function revealSelected(root) {
  const sheet = root.querySelector('.pick-panel');
  const slot = root.querySelector('.slot.selected');
  if (!sheet || !slot || getComputedStyle(sheet).position !== 'fixed') return;
  // Where the sheet's top ends up once it has slid in.
  const top = window.innerHeight - parseFloat(getComputedStyle(sheet).bottom) - sheet.offsetHeight;
  const gap = slot.getBoundingClientRect().bottom - (top - 12);
  if (gap > 0) window.scrollBy({ top: gap, behavior: 'smooth' });
}

// Keys: "xi:3", "bench:2" (places), "p:<id>" (a player outside the squad)
// and "spot:DMC" (a free position on the pitch to move an XI player to).
function playerAt(lineup, key) {
  const [kind, value] = key.split(':');
  if (kind === 'p') return value;
  return (kind === 'xi' ? lineup.xi : lineup.bench)[Number(value)] || null;
}

// Puts a player into a place; whoever was there takes his old place.
function place(lineup, key, playerId) {
  const [kind, value] = key.split(':');
  const list = kind === 'xi' ? lineup.xi : lineup.bench;
  const index = Number(value);
  const displaced = list[index] || null;
  const fromXi = lineup.xi.indexOf(playerId);
  const fromBench = lineup.bench.indexOf(playerId);
  list[index] = playerId;
  if (fromXi >= 0 && !(kind === 'xi' && fromXi === index)) lineup.xi[fromXi] = displaced;
  else if (fromBench >= 0 && !(kind === 'bench' && fromBench === index)) lineup.bench[fromBench] = displaced;
  lineup.bench = lineup.bench.filter(Boolean);
}

// An XI player moved to a free position: the shape changes (a little
// familiarity is lost, as with any change of formation).
function moveToSpot(club, from, spot) {
  if (!from.startsWith('xi:')) return false;
  const formation = moveSpot(club.tactics.formation, Number(from.slice(3)), spot);
  if (formation === club.tactics.formation) return false;
  club.tactics.formation = formation;
  club.familiarity = Math.max(30, (club.familiarity ?? 70) - 5);
  save();
  return true;
}

function move(club, from, to) {
  if (to.startsWith('spot:')) return moveToSpot(club, from, to.slice(5));
  const playerId = playerAt(club.lineup, from);
  if (!playerId || from === to || to.startsWith('p:')) return false;
  place(club.lineup, to, playerId);
  club.autoPick = false;
  save();
  return true;
}

function tapPlace(club, ui, paint, key) {
  if (dragJustEnded()) return;
  const selected = ui.selected;
  if (selected === key) ui.selected = null;
  else if (key.startsWith('spot:')) { if (selected) move(club, selected, key); ui.selected = null; }
  else if (selected && (playerAt(club.lineup, selected) || selected.startsWith('p:'))) { move(club, selected, key); ui.selected = null; }
  else ui.selected = key;
  paint();
}

function lineupView(game, club, players, ui, paint) {
  const slots = slotCoordinates(club.tactics.formation);
  const onDrop = (from, to) => { if (move(club, from, to)) { ui.selected = null; paint(); } };
  const slot = (key, pos, style) => {
    const button = slotButton(game, playerAt(club.lineup, key), pos, { style, selected: ui.selected === key, onClick: () => tapPlace(club, ui, paint, key) });
    button.dataset.drop = key;
    if (playerAt(club.lineup, key)) { button.dataset.drag = key; draggable(button, onDrop); }
    return button;
  };
  return [
    h('div', { class: 'lineup-layout' },
      h('div', { class: 'lineup-main' },
        h('p', { class: 'muted small lineup-hint' }, `Схема ${formationName(club.tactics.formation)}${isCustomFormation(club.tactics.formation) ? ' (своя)' : ''}. Торкнись позиції — побачиш, хто там найсильніший. Затисни гравця й перетягни на іншого або на вільне коло на полі, щоб змінити його позицію.`),
        h('div', { class: 'pitch' },
          freeSpots(slots, ui, (key) => tapPlace(club, ui, paint, key)),
          slots.map((s, index) => slot(`xi:${index}`, s.pos, { left: `${s.x}%`, bottom: `${s.y}%` }))),
        strengthCard(game, club, players, slots, paint)),
      h('div', { class: 'lineup-side' },
        h('section', { class: 'card bench-card' },
          h('h2', {}, `Запасні · ${club.lineup.bench.filter(Boolean).length}/${BENCH_SIZE}`),
          h('div', { class: 'bench' }, Array.from({ length: BENCH_SIZE }, (_, index) => slot(`bench:${index}`, null)))),
        ui.selected ? pickPanel(game, club, players, ui, paint, slots, onDrop) : reservesCard(game, club, players, ui, paint, onDrop),
        assistantCard(game, club, players, ui, paint),
        leadersCard(game, club, players, paint))),
  ];
}

// Free positions on the pitch (as in Football Manager): drop or tap an XI
// player there to change his position and the shape.
function freeSpots(slots, ui, onTap) {
  const taken = new Set(slots.map((s) => s.spot));
  const armed = ui.selected?.startsWith('xi:') && ui.selected !== 'xi:0';
  return SPOT_IDS.filter((id) => id !== 'GK' && !taken.has(id)).map((id) => h('button', {
    class: `spot${armed ? ' armed' : ''}`, 'data-drop': `spot:${id}`, 'aria-label': `Позиція ${POSITION_SHORT[SPOTS[id].pos]}`,
    style: { left: `${SPOTS[id].x}%`, bottom: `${SPOTS[id].y}%` }, onClick: () => onTap(`spot:${id}`),
  }, POSITION_SHORT[SPOTS[id].pos]));
}

function slotButton(game, playerId, pos, { style, selected, onClick }) {
  const player = playerId ? game.players[playerId] : null;
  const rating = player ? Math.round(pos ? slotRating(player, pos) : overall(player)) : '';
  const off = player && pos && player.pos !== pos && playerFit(player, pos) < 0.98;
  const tired = player && (player.condition ?? 100) < 75;
  return h('button', { class: `slot${pos ? ' on-pitch' : ''}${selected ? ' selected' : ''}${player ? '' : ' empty'}`, style, onClick },
    h('span', { class: 'slot-pos' }, pos ? POSITION_SHORT[pos] : player ? POSITION_SHORT[player.pos] : '—'),
    h('span', { class: 'slot-name' }, player ? shortName(player) : 'Порожньо'),
    player ? h('span', { class: `slot-rating ${off ? 'r-low' : ratingBand(rating)}` }, rating) : null,
    off ? h('span', { class: 'slot-flag', title: 'Не своя позиція' }, '!') : tired ? h('span', { class: 'slot-flag tired', title: 'Втомлений' }, '⚡') : null);
}

// How a player fits a place: natural rating → rating there.
function fitText(player, pos) {
  const fit = playerFit(player, pos);
  if (fit >= 1) return 'рідна позиція';
  if (fit >= 0.98) return 'може грати тут';
  const drop = Math.round(slotRating(player, player.pos)) - Math.round(slotRating(player, pos));
  return drop > 0 ? `не своя позиція · −${drop}` : 'не своя позиція';
}

function statusText(club, player) {
  const where = club.lineup.xi.includes(player.id) ? 'в основі' : club.lineup.bench.includes(player.id) ? 'на лаві' : '';
  const status = player.injury ? `🚑 ${player.injury.days} дн.` : player.susp > 0 ? '🟥 дискв.' : `сили ${Math.round(player.condition ?? 100)}%`;
  return [status, where].filter(Boolean).join(' · ');
}

// Everyone, best for the chosen place first. Phone: a sheet from the bottom.
function pickPanel(game, club, players, ui, paint, slots, onDrop) {
  const key = ui.selected;
  const [kind, value] = key.split(':');
  const pos = kind === 'xi' ? slots[Number(value)].pos : null;
  if (kind === 'p') return reservesCard(game, club, players, ui, paint, onDrop);
  const sorted = [...players].sort((a, b) => (pos ? slotRating(b, pos) - slotRating(a, pos) : overall(b) - overall(a)));
  return h('section', { class: 'card card-flush pick-panel' },
    h('div', { class: 'pick-head' },
      h('h2', { class: 'card-title' }, pos ? `Хто грає: ${POSITION_SHORT[pos]}` : 'Хто на лаві'),
      h('button', { class: 'icon-btn', 'aria-label': 'Закрити', onClick: () => { ui.selected = null; paint(); } }, '✕')),
    h('p', { class: 'muted small card-note' }, 'Обери гравця або торкнись іншої позиції, щоб поміняти їх місцями.'),
    h('div', { class: 'pick-list' }, sorted.map((player) => {
      const natural = Math.round(slotRating(player, player.pos));
      const here = Math.round(pos ? slotRating(player, pos) : natural);
      return h('button', {
        class: playerAt(club.lineup, key) === player.id ? 'player-row current' : 'player-row', disabled: !isAvailable(player),
        onClick: () => { place(club.lineup, key, player.id); club.autoPick = false; ui.selected = null; save(); paint(); },
      },
      posBadge(player),
      h('span', { class: 'player-main' }, h('strong', {}, player.name),
        h('span', { class: 'muted small' }, [pos ? fitText(player, pos) : '', statusText(club, player)].filter(Boolean).join(' · '))),
      pos && here < natural ? h('span', { class: 'fit-drop' }, `${natural} →`) : null,
      h('span', { class: `rating ${ratingBand(here)}` }, here));
    })));
}

// Players outside the matchday squad: drag one in, or tap him and then a place.
function reservesCard(game, club, players, ui, paint, onDrop) {
  const inSquad = new Set([...club.lineup.xi, ...club.lineup.bench]);
  const order = (p) => POSITIONS.indexOf(p.pos);
  const rest = players.filter((p) => !inSquad.has(p.id)).sort((a, b) => order(a) - order(b) || overall(b) - overall(a));
  return h('section', { class: 'card card-flush reserves-card' },
    h('h2', { class: 'card-title' }, `Поза заявкою · ${rest.length}`),
    h('p', { class: 'muted small card-note' }, ui.selected?.startsWith('p:') ? 'Тепер торкнись позиції на полі або місця на лаві.' : 'Перетягни гравця на поле чи лаву, або торкнись його, а потім місця.'),
    h('div', { class: 'pick-list' }, rest.map((player) => {
      const key = `p:${player.id}`;
      const row = h('button', {
        class: ui.selected === key ? 'player-row selected' : 'player-row', disabled: !isAvailable(player),
        onClick: () => { if (dragJustEnded()) return; ui.selected = ui.selected === key ? null : key; paint(); },
      },
      posBadge(player),
      h('span', { class: 'player-main' }, h('strong', {}, player.name), h('span', { class: 'muted small' }, statusText(club, player))),
      h('span', { class: `rating ${ratingBand(overall(player))}` }, overall(player)));
      if (isAvailable(player)) { row.dataset.drag = key; draggable(row, onDrop); }
      return row;
    })));
}

// Strength of the XI and the places where a player's rating drops.
function strengthCard(game, club, players, slots, paint) {
  const value = (xi) => xi.reduce((sum, id, i) => sum + (id ? slotRating(game.players[id], slots[i].pos) : 0), 0) / slots.length;
  const mine = value(club.lineup.xi);
  const best = value(autoLineup(players, club.tactics.formation).xi);
  const off = club.lineup.xi.map((id, i) => [id && game.players[id], slots[i].pos]).filter(([p, pos]) => p && playerFit(p, pos) < 0.98);
  const fmt = (n) => n.toFixed(1).replace('.', ',');
  return h('section', { class: 'card strength-card' },
    h('div', { class: 'info-row' }, h('span', {}, 'Сила основи'), h('strong', {}, fmt(mine))),
    best > mine + 0.05 ? h('div', { class: 'info-row' }, h('span', { class: 'muted' }, 'Асистент зібрав би'), h('strong', { class: 'good' }, fmt(best))) : null,
    off.map(([p, pos]) => h('p', { class: 'small warn-line' }, `! ${shortName(p)} (${POSITION_SHORT[p.pos]}) на ${POSITION_SHORT[pos]}: ${Math.round(slotRating(p, p.pos))} → ${Math.round(slotRating(p, pos))}`)));
}

function assistantCard(game, club, players, ui, paint) {
  const toggleAuto = () => { club.autoPick = !club.autoPick; if (club.autoPick) club.lineup = autoLineup(players, club.tactics.formation); save(); paint(); };
  const level = club.youthChance ?? 0;
  return h('section', { class: 'card' },
    h('h2', {}, 'Асистент'),
    h('button', { class: club.autoPick ? 'btn btn-block btn-primary' : 'btn btn-block', 'aria-pressed': String(Boolean(club.autoPick)), onClick: toggleAuto },
      club.autoPick ? 'Обирає склад на кожен матч: увімк.' : 'Обирає склад на кожен матч: вимк.'),
    h('button', { class: 'btn btn-block', onClick: () => { club.lineup = autoLineup(players, club.tactics.formation); ui.selected = null; save(); paint(); } }, 'Підібрати зараз'),
    h('p', { class: 'muted small' }, 'Асистент ставить кожного туди, де команда загалом найсильніша, з урахуванням рейтингу на позиції, сил і форми. Зміниш склад вручну — автовибір вимкнеться.'),
    h('p', { class: 'muted small slider-label' }, `Шанс молоді (до 21 р.): ${YOUTH_CHANCE[level]}`),
    h('div', { class: 'scale scale-3' }, YOUTH_CHANCE.map((name, index) => h('button', {
      class: level === index ? 'scale-step selected' : 'scale-step', 'aria-label': `Шанс молоді: ${name}`,
      onClick: () => { club.youthChance = index; save(); paint(); },
    }, index + 1))));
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
    captain ? h('p', { class: 'muted small' }, `Зараз з пов'язкою: ${game.players[captain].name} · лідерство ${leadershipText(game, captain)}. Досвідчений капітан додає команді до +1%.`) : null,
    choose('Пенальті', setPieces.pen, setKey('pen'), [...outfield].sort((a, b) => b.attrs[1] - a.attrs[1])),
    choose('Штрафні', setPieces.fk, setKey('fk'), [...outfield].sort((a, b) => freeKickSkill(b.attrs) - freeKickSkill(a.attrs))),
    h('p', { class: 'muted small' }, 'Якщо обраного гравця немає на полі, б\'є найкращий з тих, хто грає.'));
}
