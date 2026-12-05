// Buying a player: offer to the club, then a contract offer to the player.
// Also used for free agents (contract only) and renewing own contracts.
import { h, notifyError, toast, setChildren } from './dom.js';
import { icon } from './icons.js';
import { getSession, persist, userClub } from '../state.js';
import { navigate } from '../router.js';
import { overall } from '../players.js';
import { formatMoney, niceAmount, baseWage } from '../economy.js';
import { valueOf, askingPrice, offerToClub, payClause, requestLoan, acceptLoan, offerContract, playerDemand, renewalDemand, renewContract, userWageRoom } from '../transfers.js';

const YEARS = [1, 2, 3, 4, 5];

function stepper(value, step, onChange, format) {
  return h('div', { class: 'stepper' },
    h('button', { class: 'icon-btn', 'aria-label': 'Менше', onClick: () => onChange(Math.max(0, value - step)) }, '−'),
    h('strong', { class: 'stepper-value' }, format(value)),
    h('button', { class: 'icon-btn', 'aria-label': 'Більше', onClick: () => onChange(value + step) }, '+'),
  );
}

const save = () => persist().catch(notifyError);

export function renderOffer(playerId) {
  const { game } = getSession();
  const player = game.players[playerId];
  if (!player) return h('p', {}, 'Гравця не знайдено');
  const value = valueOf(game, player);
  const ui = {
    fee: value,
    wage: niceAmount(baseWage(player, game.leagues[userClub(game).leagueId].wageScale || 1)),
    years: 3,
    message: '',
  };
  const root = h('div', {});
  const paint = () => setChildren(root, ...offerView(game, player, ui, paint).flat(Infinity).filter(Boolean));
  paint();
  return root;
}

function offerView(game, player, ui, paint) {
  const club = userClub(game);
  const deal = (game.negotiations || {})[player.id];
  const stage = !player.clubId ? 'player' : deal && deal.stage === 'player' ? 'player' : 'club';
  return [
    h('button', { class: 'btn btn-ghost', onClick: () => navigate(`/player/${player.id}`) }, icon('back', 20), 'До гравця'),
    h('h1', { class: 'page-title' }, player.name),
    h('section', { class: 'card info-list' },
      row('Клуб', player.clubId ? game.clubs[player.clubId].name : 'Вільний агент'),
      row('Рейтинг', overall(player)),
      row('Вартість', formatMoney(valueOf(game, player))),
      player.clause ? row('Відступні', formatMoney(player.clause)) : null,
      row('Твій бюджет', formatMoney(club.finance.transferBudget)),
      row('Запас по зарплатах', `${formatMoney(userWageRoom(game))}/тиж`),
    ),
    stage === 'club' ? clubStage(game, player, ui, paint, deal) : playerStage(game, player, ui, paint, deal),
    ui.message ? h('p', { class: 'note' }, ui.message) : null,
  ];
}

function row(label, value) {
  return h('div', { class: 'info-row' }, h('span', { class: 'muted' }, label), h('strong', {}, value));
}

function clubStage(game, player, ui, paint, deal) {
  const step = niceAmount(Math.max(50000, valueOf(game, player) * 0.05));
  const run = (result) => {
    ui.message = {
      accepted: 'Клуб погодився! Тепер домовся з гравцем.',
      counter: `Клуб хоче ${formatMoney(result.asking)}.`,
      rejected: 'Клуб відмовив і місяць не хоче говорити.',
      blocked: 'Клуб поки що не хоче вести переговори.',
      closed: 'Трансферне вікно закрите.',
    }[result.status];
    if (result.status === 'counter') ui.fee = result.asking;
    save();
    paint();
  };
  return h('section', { class: 'card' },
    h('h2', {}, 'Пропозиція клубу'),
    deal && deal.stage === 'club' ? h('p', { class: 'muted small' }, `Раунд ${deal.round} з 3 · клуб просить ${formatMoney(deal.asking)}`) : h('p', { class: 'muted small' }, 'До 3 раундів торгу'),
    stepper(ui.fee, step, (fee) => { ui.fee = fee; paint(); }, formatMoney),
    h('button', { class: 'btn btn-primary btn-block', onClick: () => run(offerToClub(game, player.id, ui.fee)) }, 'Надіслати пропозицію'),
    player.clause ? h('button', { class: 'btn btn-block', onClick: () => run(payClause(game, player.id)) }, `Сплатити відступні ${formatMoney(player.clause)}`) : null,
    h('button', { class: 'btn btn-block', onClick: () => {
      const result = requestLoan(game, player.id);
      ui.message = result.status === 'accepted' ? 'Клуб віддає гравця в оренду. Домовся з ним про зарплату.' : result.status === 'closed' ? 'Трансферне вікно закрите.' : 'Клуб не віддає цього гравця в оренду.';
      save();
      paint();
    } }, 'Попросити в оренду'),
    h('button', { class: 'btn btn-block', onClick: () => {
      const result = requestLoan(game, player.id, true);
      ui.message = result.status === 'accepted' ? `Оренда з правом викупу за ${formatMoney(result.option)}. Домовся з гравцем.` : result.status === 'closed' ? 'Трансферне вікно закрите.' : 'Клуб не віддає ключового гравця навіть з правом викупу.';
      save();
      paint();
    } }, 'Оренда з правом викупу'),
    h('p', { class: 'muted small' }, `Орієнтир клубу: ${formatMoney(askingPrice(game, player))}`),
  );
}

// A loan keeps the player's contract; the user's club pays that wage.
function loanStage(game, player, deal) {
  const wage = player.contract?.wage || 0;
  const room = userWageRoom(game);
  const until = game.season.startYear + (game.season.finished ? 1 : 0) + 1;
  return h('section', { class: 'card' },
    h('h2', {}, `Оренда до літа ${until}`),
    h('p', {}, `Контракт гравця не змінюється. Його зарплату ${formatMoney(wage)}/тиж, поки він в оренді, платить твій клуб, а ${game.clubs[player.clubId].name} — нічого.`),
    deal.option ? h('p', { class: 'muted small' }, `Право викупу до кінця оренди: ${formatMoney(deal.option)}`) : null,
    wage > room ? h('p', { class: 'note' }, `Зарплати перевищать бюджет на ${formatMoney(wage - room)}/тиж.`) : null,
    h('button', { class: 'btn btn-primary btn-block', onClick: () => {
      const result = acceptLoan(game, player.id);
      if (result.status === 'signed') {
        toast(`${player.name} — в оренді у тебе`);
        save();
        navigate('/squad/loans');
      } else toast(result.status === 'refused' ? 'Гравець не хоче в клуб такого рівня' : 'Оренда вже неможлива');
    } }, 'Погодити оренду'));
}

function playerStage(game, player, ui, paint, deal) {
  if (deal?.loan) return loanStage(game, player, deal);
  const demand = playerDemand(game, player, userClub(game));
  if (demand.refuse) return h('section', { class: 'card' }, h('p', {}, 'Гравець не хоче переходити в клуб такого рівня.'));
  return h('section', { class: 'card' },
    h('h2', {}, 'Контракт гравцю'),
    deal ? h('p', { class: 'muted small' }, `Сума трансферу: ${formatMoney(deal.fee)}`) : null,
    h('p', { class: 'muted small' }, 'Зарплата на тиждень'),
    stepper(ui.wage, niceAmount(Math.max(500, ui.wage * 0.05)), (wage) => { ui.wage = wage; paint(); }, (v) => `${formatMoney(v)}/тиж`),
    h('p', { class: 'muted small' }, 'Термін'),
    h('div', { class: 'scale' }, YEARS.map((years) => h('button', {
      class: ui.years === years ? 'scale-step selected' : 'scale-step',
      onClick: () => { ui.years = years; paint(); },
    }, `${years}р`))),
    h('button', { class: 'btn btn-primary btn-block', onClick: () => submitContract(game, player, ui, paint) }, 'Запропонувати контракт'),
  );
}

function submitContract(game, player, ui, paint) {
  const result = offerContract(game, player.id, ui.wage, ui.years);
  if (result.status === 'signed') {
    toast(`${player.name} — твій гравець!`);
    save();
    navigate('/squad');
    return;
  }
  ui.message = {
    rejected: `Мало. Гравець хоче близько ${formatMoney(result.demand || 0)}/тиж.`,
    refused: 'Гравець відмовляється переходити.',
    failed: 'Гравець образився — переговори зірвано. Спробуй через місяць.',
    budget: 'Не вистачає трансферного бюджету.',
    invalid: 'Спершу домовся з клубом.',
  }[result.status];
  save();
  paint();
}

export function renderRenew(playerId) {
  const { game } = getSession();
  const player = game.players[playerId];
  const demand = renewalDemand(game, player);
  const ui = { wage: demand, years: 3, message: '' };
  const root = h('div', {});
  const paint = () => setChildren(root,
    h('button', { class: 'btn btn-ghost', onClick: () => navigate(`/player/${player.id}`) }, icon('back', 20), 'До гравця'),
    h('h1', { class: 'page-title' }, `Новий контракт: ${player.name}`),
    h('section', { class: 'card' },
      h('p', { class: 'muted small' }, `Зараз ${formatMoney(player.contract.wage)}/тиж до літа ${player.contract.until}. Гравець хоче ~${formatMoney(demand)}/тиж.`),
      stepper(ui.wage, niceAmount(Math.max(500, ui.wage * 0.05)), (wage) => { ui.wage = wage; paint(); }, (v) => `${formatMoney(v)}/тиж`),
      h('div', { class: 'scale' }, YEARS.map((years) => h('button', {
        class: ui.years === years ? 'scale-step selected' : 'scale-step',
        onClick: () => { ui.years = years; paint(); },
      }, `${years}р`))),
      h('button', { class: 'btn btn-primary btn-block', onClick: () => {
        const result = renewContract(game, player.id, ui.wage, ui.years);
        if (result.status === 'signed') { toast('Контракт продовжено'); save(); navigate(`/player/${player.id}`); return; }
        ui.message = 'Гравця не влаштовує зарплата.';
        paint();
      } }, 'Запропонувати'),
    ),
    ui.message ? h('p', { class: 'note' }, ui.message) : null,
  );
  paint();
  return root;
}
