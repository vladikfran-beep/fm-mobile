// Transfers: negotiations with clubs (up to 3 rounds), contract talks with
// players, loans, release clauses, offers for the user's players and the AI market.
import { overall } from './players.js';
import { playerValue, baseWage, niceAmount, formatMoney, transferWindowOpen, wageBill } from './economy.js';
import { starEffect } from './staff.js';
import { addMessage } from './inbox.js';
import { loanStart } from './loans.js';

const MAX_ROUNDS = 3;
const MIN_SQUAD = 20;
const MAX_SQUAD = 34;

const year = (game) => game.season.startYear;
// Contracts signed after the last match of a season start with the next one.
const contractYear = (game) => game.season.startYear + (game.season.finished ? 1 : 0);
export const valueOf = (game, player) => playerValue(player, year(game));

function clubRank(game, player) {
  const club = game.clubs[player.clubId];
  if (!club) return 99;
  const ratings = club.playerIds.map((id) => overall(game.players[id])).sort((a, b) => b - a);
  return ratings.indexOf(overall(player)) + 1;
}

// What the selling club wants: key players cost more.
export function askingPrice(game, player) {
  const rank = clubRank(game, player);
  const importance = rank <= 3 ? 1.6 : rank <= 11 ? 1.3 : 1;
  const prospect = year(game) - player.born <= 21 && player.pot - overall(player) >= 8 ? 1.2 : 1;
  return niceAmount(valueOf(game, player) * importance * prospect);
}

function negotiation(game, playerId) {
  game.negotiations = game.negotiations || {};
  return game.negotiations[playerId];
}

// Stage 1: the club. Returns { status: accepted | counter | rejected | blocked, asking }.
export function offerToClub(game, playerId, fee) {
  const player = game.players[playerId];
  if (!transferWindowOpen(game.date)) return { status: 'closed' };
  let deal = negotiation(game, playerId);
  if (deal && deal.blockedUntil && deal.blockedUntil > game.date) return { status: 'blocked' };
  if (!deal || deal.stage === 'failed') {
    deal = { stage: 'club', round: 0, asking: askingPrice(game, player) };
    game.negotiations[playerId] = deal;
  }
  deal.round += 1;
  deal.fee = fee;
  if (fee >= deal.asking) return acceptClub(deal);
  if (deal.round >= MAX_ROUNDS || fee < deal.asking * 0.6) {
    deal.stage = 'failed';
    deal.blockedUntil = addDaysSimple(game.date, 30);
    return { status: 'rejected' };
  }
  deal.asking = niceAmount(deal.asking - (deal.asking - fee) * 0.25);
  return { status: 'counter', asking: deal.asking };
}

function acceptClub(deal) {
  deal.stage = 'player';
  deal.talks = 0;
  return { status: 'accepted' };
}

export function payClause(game, playerId) {
  const player = game.players[playerId];
  if (!player.clause || !transferWindowOpen(game.date)) return { status: 'closed' };
  game.negotiations = game.negotiations || {};
  game.negotiations[playerId] = { stage: 'player', round: 1, fee: player.clause, asking: player.clause, talks: 0 };
  return { status: 'accepted' };
}

// Loans are for squad players and youngsters, not for a club's stars. With
// an option to buy the club lets more players go (not its top five).
export function requestLoan(game, playerId, withOption = false) {
  const player = game.players[playerId];
  if (!transferWindowOpen(game.date) || player.loan) return { status: 'closed' };
  const rank = clubRank(game, player);
  const age = year(game) - player.born;
  if (withOption ? rank <= 5 : rank <= 11 || (age > 24 && rank <= 16)) return { status: 'rejected' };
  const option = withOption ? niceAmount(askingPrice(game, player) * 1.1) : null;
  game.negotiations = game.negotiations || {};
  game.negotiations[playerId] = { stage: 'player', round: 1, fee: 0, loan: true, option, talks: 0 };
  return { status: 'accepted', option };
}

// Exercising the option: the loan becomes a permanent transfer.
export function buyOption(game, playerId) {
  const player = game.players[playerId];
  const club = game.clubs[game.userClubId];
  const option = player.loan?.option;
  if (!option || player.clubId !== club.id) return { status: 'invalid' };
  if (option > club.finance.transferBudget) return { status: 'budget' };
  const from = game.clubs[player.loan.from];
  from.finance.balance += option;
  from.finance.transferBudget += option * 0.7;
  from.finance.season.transfersOut += option;
  club.finance.balance -= option;
  club.finance.transferBudget -= option;
  club.finance.season.transfersIn += option;
  logTransfer(game, player, from.id, club.id, option);
  player.loan = null;
  player.contract = { wage: player.contract?.wage || baseWage(player, club.wageScale || 1), until: contractYear(game) + 3 };
  return { status: 'bought' };
}

// What the player wants to sign; may refuse a club far below his level.
export function playerDemand(game, player, club) {
  const ovr = overall(player);
  if (club.level < ovr - 18 && !player.youth) return { refuse: true };
  const league = game.leagues[club.leagueId];
  const current = player.contract?.wage || 0;
  const ambition = club.level < ovr - 8 ? 1.3 : club.level >= ovr ? 0.95 : 1.1;
  const negotiation = 1 - starEffect(game.manager.stars.negotiation) * 0.12;
  const wage = Math.max(current * 1.1, baseWage(player, league.wageScale || 1)) * ambition * negotiation;
  return { refuse: false, wage: niceAmount(wage) };
}

// Stage 2: the player. years 1..5.
export function offerContract(game, playerId, wage, years) {
  const player = game.players[playerId];
  const club = game.clubs[game.userClubId];
  const deal = negotiation(game, playerId);
  const free = !player.clubId;
  if (!free && (!deal || deal.stage !== 'player')) return { status: 'invalid' };
  const demand = playerDemand(game, player, club);
  if (demand.refuse) return { status: 'refused' };
  const fee = deal ? deal.fee : 0;
  if (!deal?.loan && fee > club.finance.transferBudget) return { status: 'budget' };
  if (wage < demand.wage * (years >= 4 ? 1.02 : 1)) {
    if (deal) deal.talks = (deal.talks || 0) + 1;
    if (deal && deal.talks >= MAX_ROUNDS) {
      deal.stage = 'failed';
      deal.blockedUntil = addDaysSimple(game.date, 30);
      return { status: 'failed' };
    }
    return { status: 'rejected', demand: demand.wage };
  }
  if (deal?.loan) return acceptLoan(game, playerId);
  const contract = { wage, until: contractYear(game) + years };
  executeTransfer(game, playerId, game.userClubId, fee, contract);
  if (deal) delete game.negotiations[playerId];
  return { status: 'signed' };
}

export function executeTransfer(game, playerId, toClubId, fee, contract) {
  const player = game.players[playerId];
  const from = player.clubId ? game.clubs[player.clubId] : null;
  const to = game.clubs[toClubId];
  if (from) {
    from.playerIds = from.playerIds.filter((id) => id !== playerId);
    from.finance.balance += fee;
    from.finance.transferBudget += fee * 0.7;
    from.finance.season.transfersOut += fee;
    if (from.lineup) from.lineup = null;
  } else {
    game.freeAgents = (game.freeAgents || []).filter((id) => id !== playerId);
  }
  to.playerIds.push(playerId);
  to.finance.balance -= fee;
  to.finance.transferBudget -= fee;
  to.finance.season.transfersIn += fee;
  if (from && fee > 0) paySellOn(game, player, from, fee);
  logTransfer(game, player, from?.id || null, toClubId, fee);
  player.clubId = toClubId;
  player.contract = contract;
  player.youth = false;
  player.nationalPool = false;
  player.listed = false;
  player.loan = null;
  player.morale = Math.max(player.morale ?? 60, 65);
  if (to.id === game.userClubId) to.lineup = null;
}

// A sell-on clause pays the former club a share of the next sale.
function paySellOn(game, player, from, fee) {
  const clause = player.sellOn;
  if (!clause || clause.clubId === from.id || !game.clubs[clause.clubId]?.finance) return;
  const share = niceAmount(fee * clause.pct);
  const club = game.clubs[clause.clubId];
  club.finance.balance += share;
  club.finance.transferBudget += share * 0.7;
  club.finance.season.transfersOut += share;
  player.sellOn = null;
  if (club.id === game.userClubId) {
    addMessage(game, { type: 'news', title: 'Відсоток від перепродажу', text: `${player.name} перейшов за ${formatMoney(fee)} — твій клуб отримав ${formatMoney(share)}.` });
  }
}

// Recent deals for the market news feed.
function logTransfer(game, player, fromId, toId, fee, loan = false) {
  game.transferLog = game.transferLog || [];
  game.transferLog.unshift({ date: game.date, playerId: player.id, name: player.name, from: fromId, to: toId, fee, loan });
  if (game.transferLog.length > 80) game.transferLog.length = 80;
}

// A loan is agreed on the player's existing contract: the user's club pays
// his wage for as long as he is here (see js/loans.js).
export function acceptLoan(game, playerId) {
  const player = game.players[playerId];
  const deal = negotiation(game, playerId);
  if (!deal?.loan || deal.stage !== 'player') return { status: 'invalid' };
  if (playerDemand(game, player, game.clubs[game.userClubId]).refuse) return { status: 'refused' };
  const from = game.clubs[player.clubId];
  executeLoan(game, playerId, game.userClubId, deal.option || null);
  delete game.negotiations[playerId];
  addMessage(game, {
    type: 'news', title: `Оренда: ${player.name}`,
    text: `${player.name} грає за тебе до літа ${player.loan.until}. Його зарплату ${formatMoney(player.contract?.wage || 0)}/тиж весь цей час платить твій клуб, а не ${from.name}.`,
    data: { route: '/squad/loans' },
  });
  return { status: 'signed' };
}

function executeLoan(game, playerId, toClubId, option = null) {
  const player = game.players[playerId];
  const from = game.clubs[player.clubId];
  from.playerIds = from.playerIds.filter((id) => id !== playerId);
  if (from.lineup) from.lineup = null;
  game.clubs[toClubId].playerIds.push(playerId);
  logTransfer(game, player, from.id, toClubId, 0, true);
  player.loan = { from: from.id, until: contractYear(game) + 1, option, start: loanStart(game, player) };
  player.clubId = toClubId;
  player.youth = false;
}

// Loan a user's player to a weaker club that needs the position.
export function loanOut(game, playerId) {
  const player = game.players[playerId];
  if (!transferWindowOpen(game.date)) return { status: 'closed' };
  const ovr = overall(player);
  const target = Object.values(game.clubs)
    .filter((club) => club.playerIds && club.id !== game.userClubId && club.country === game.clubs[game.userClubId].country)
    .filter((club) => club.level <= ovr + 2 && club.level >= ovr - 12)
    .sort((a, b) => b.level - a.level)[0];
  if (!target) return { status: 'rejected' };
  executeLoan(game, playerId, target.id);
  addMessage(game, {
    type: 'news', title: `В оренді: ${player.name}`,
    text: `${player.name} грає за ${target.name} до літа ${player.loan.until}. Його зарплату ${formatMoney(player.contract?.wage || 0)}/тиж платить ${target.name}, твій клуб економить ці гроші.`,
    data: { route: '/squad/loans' },
  });
  return { status: 'loaned', clubId: target.id };
}

export function renewalDemand(game, player) {
  const club = game.clubs[player.clubId];
  const league = game.leagues[club.leagueId];
  const fair = baseWage(player, league.wageScale || 1);
  const negotiation = 1 - starEffect(game.manager.stars.negotiation) * 0.12;
  return niceAmount(Math.max(player.contract.wage * 1.1, fair) * negotiation);
}

export function renewContract(game, playerId, wage, years) {
  const player = game.players[playerId];
  if (wage < renewalDemand(game, player)) return { status: 'rejected' };
  player.contract = { wage, until: contractYear(game) + years };
  return { status: 'signed' };
}

export function releasePlayer(game, playerId) {
  const player = game.players[playerId];
  const club = game.clubs[player.clubId];
  const remaining = Math.max(0, player.contract.until - year(game) - 1);
  const payout = player.contract.wage * 52 * remaining * 0.5;
  club.finance.balance -= payout;
  club.playerIds = club.playerIds.filter((id) => id !== playerId);
  club.lineup = null;
  player.clubId = null;
  player.contract = null;
  game.freeAgents = game.freeAgents || [];
  game.freeAgents.push(playerId);
  return payout;
}

function addDaysSimple(date, days) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}

// ---- weekly market (AI) -------------------------------------------------

export function weeklyTransfers(game, rng) {
  if (!transferWindowOpen(game.date)) return;
  incomingOffers(game, rng);
  aiTransfers(game, rng);
  aiFreeAgents(game, rng);
}

// Deadline day: a last rush of deals and bids before the window shuts.
export function deadlineRush(game, rng) {
  incomingOffers(game, rng, 0.9);
  aiTransfers(game, rng, 90);
}

function incomingOffers(game, rng, chance = null) {
  const club = game.clubs[game.userClubId];
  const listed = club.playerIds.filter((id) => game.players[id].listed);
  if (!rng.chance(chance ?? (listed.length ? 0.6 : 0.25))) return;
  const pool = listed.length && rng.chance(0.7) ? listed : club.playerIds;
  const player = game.players[rng.pick(pool)];
  const value = valueOf(game, player);
  const buyer = Object.values(game.clubs).find((c) => c.playerIds && c.id !== club.id
    && c.level >= overall(player) - 6 && c.level <= overall(player) + 10
    && c.finance.transferBudget >= value * 0.9 && rng.chance(0.08));
  if (!buyer) return;
  const fee = niceAmount(value * (0.85 + rng.next() * 0.45));
  addMessage(game, {
    type: 'offer', title: `Пропозиція за ${player.name}`,
    text: `${buyer.name} пропонує ${formatMoney(fee)} (вартість ${formatMoney(value)}).`,
    data: { playerId: player.id, clubId: buyer.id, fee, round: 1 },
  });
}

// action: accept | sellon (−10% now, 15% of the next sale) | reject | counter
export function respondToOffer(game, message, action, rng) {
  const { playerId, clubId, fee } = message.data;
  const player = game.players[playerId];
  message.read = true;
  if (player.clubId !== game.userClubId || !transferWindowOpen(game.date)) { message.resolved = true; return { status: 'expired' }; }
  if (action === 'reject') { message.resolved = true; return { status: 'rejected' }; }
  if (action === 'counter') {
    const counter = niceAmount(fee * 1.2);
    if (counter > valueOf(game, player) * 1.45 || !rng.chance(0.6)) { message.resolved = true; return { status: 'walked' }; }
    message.data.fee = counter;
    message.text = `${game.clubs[clubId].name} погоджується на ${formatMoney(counter)}.`;
    return { status: 'countered', fee: counter };
  }
  const buyer = game.clubs[clubId];
  const price = action === 'sellon' ? niceAmount(fee * 0.9) : fee;
  executeTransfer(game, playerId, clubId, price, { wage: baseWage(player, buyer.wageScale || 1), until: year(game) + 4 });
  if (action === 'sellon') player.sellOn = { clubId: game.userClubId, pct: 0.15 };
  message.resolved = true;
  return { status: 'sold' };
}

function weakestStarterRating(game, club, pos) {
  const ratings = club.playerIds.map((id) => game.players[id]).filter((p) => p.pos === pos).map(overall).sort((a, b) => b - a);
  return ratings.length ? ratings[Math.min(ratings.length - 1, pos === 'CB' || pos === 'CM' ? 1 : 0)] : 0;
}

function aiTransfers(game, rng, attempts = 60) {
  const clubs = Object.values(game.clubs).filter((club) => club.playerIds && club.id !== game.userClubId);
  const players = Object.values(game.players);
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const buyer = rng.pick(clubs);
    if (buyer.playerIds.length >= MAX_SQUAD || buyer.finance.transferBudget <= 0) continue;
    const pos = rng.pick(['GK', 'CB', 'RB', 'LB', 'DM', 'CM', 'AM', 'RW', 'LW', 'ST']);
    const need = weakestStarterRating(game, buyer, pos);
    let best = null;
    for (let i = 0; i < 250; i += 1) {
      const p = rng.pick(players);
      if (p.pos !== pos || !p.clubId || p.clubId === buyer.id || p.clubId === game.userClubId || p.loan) continue;
      const seller = game.clubs[p.clubId];
      const ovr = overall(p);
      if (ovr < need + 2 || seller.level > buyer.level + 3 || year(game) - p.born > 31) continue;
      if (seller.playerIds.length <= MIN_SQUAD) continue;
      if (!best || ovr > overall(best)) best = p;
    }
    if (!best) continue;
    const fee = askingPrice(game, best);
    if (fee > buyer.finance.transferBudget) continue;
    const fromName = game.clubs[best.clubId].name;
    executeTransfer(game, best.id, buyer.id, fee, { wage: baseWage(best, buyer.wageScale || 1), until: year(game) + rng.int(2, 5) });
    trimSquad(game, buyer);
    if (fee >= 25e6 || buyer.leagueId === game.clubs[game.userClubId].leagueId) {
      addMessage(game, { type: 'news', title: 'Трансфер', text: `${best.name}: ${fromName} → ${buyer.name}, ${formatMoney(fee)}` });
    }
  }
}

// Oversized squads release their weakest senior player.
function trimSquad(game, club) {
  if (club.playerIds.length <= MAX_SQUAD) return;
  const weakest = club.playerIds.map((id) => game.players[id]).filter((p) => !p.youth && !p.loan).sort((a, b) => overall(a) - overall(b))[0];
  if (weakest) releasePlayer(game, weakest.id);
}

function aiFreeAgents(game, rng) {
  const agents = (game.freeAgents || []).map((id) => game.players[id]);
  for (const player of agents.slice(0, 40)) {
    if (!rng.chance(0.3)) continue;
    const ovr = overall(player);
    const club = Object.values(game.clubs).find((c) => c.playerIds && c.id !== game.userClubId
      && c.playerIds.length < 31 && Math.abs(c.level - ovr) <= 5 && rng.chance(0.2));
    if (club) executeTransfer(game, player.id, club.id, 0, { wage: baseWage(player, club.wageScale || 1), until: year(game) + rng.int(1, 3) });
  }
}

export function userWageRoom(game) {
  const club = game.clubs[game.userClubId];
  return club.finance.wageBudget - wageBill(game, club);
}
