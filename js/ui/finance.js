// Club finances: balance and budgets, revenue and costs of the season,
// stadium and tickets, sponsor, training ground and academy.
import { h, infoRow, toast, confirmButton, notifyError, setChildren } from './dom.js';
import { icon } from './icons.js';
import { stars } from './stars.js';
import { getSession, userClub, persist } from '../state.js';
import { navigate } from '../router.js';
import { formatMoney, wageBill } from '../economy.js';
import { formatDate } from '../season/dates.js';
import { ground, ticketPrice, expectedFill, PRICE_LEVELS, expansionOptions, startExpansion } from '../stadium.js';
import { facilities, FACILITIES, upgradeCost, startUpgrade, sponsorOffers, signSponsor, activeSponsor } from '../facilities.js';

export function renderFinance() {
  const { game } = getSession();
  const club = userClub(game);
  const root = h('div', {});
  const paint = () => setChildren(root,
    h('button', { class: 'btn btn-ghost', onClick: () => navigate('/club') }, icon('back', 20), 'До клубу'),
    h('h1', { class: 'page-title' }, 'Фінанси'),
    budgetCard(game, club),
    seasonCard(club),
    stadiumCard(game, club, paint),
    sponsorCard(game, club, paint),
    facilitiesCard(game, club, paint),
  );
  paint();
  return root;
}

async function save(paint, text) {
  if (text) toast(text);
  paint();
  try { await persist(); } catch (error) { notifyError(error); }
}

function budgetCard(game, club) {
  const f = club.finance;
  return h('section', { class: 'card info-list' },
    infoRow('Баланс', h('span', { class: f.balance < 0 ? 'warn' : '' }, formatMoney(f.balance))),
    infoRow('Трансферний бюджет', formatMoney(f.transferBudget)),
    infoRow('Зарплати зараз', `${formatMoney(wageBill(game, club))}/тиж`),
    infoRow('Ліміт зарплат', `${formatMoney(f.wageBudget)}/тиж`),
    infoRow('Дохід клубу (план на сезон)', formatMoney(f.revenue)));
}

function seasonCard(club) {
  const s = club.finance.season;
  const money = (value) => formatMoney(value || 0);
  return h('section', { class: 'card info-list' },
    h('h2', { class: 'card-heading' }, 'Цей сезон'),
    infoRow('Телебачення', money(s.tv)),
    infoRow('Спонсор', money(s.sponsor)),
    infoRow('Квитки', money(s.gate)),
    infoRow('Призові УЄФА', money(s.euro)),
    infoRow('Призові кубків', money((s.prizes || 0) - (s.euro || 0))),
    infoRow('Продажі гравців', money(s.transfersOut)),
    infoRow('Зарплати', formatMoney(-(s.wages || 0))),
    s.upkeep ? infoRow('Утримання інфраструктури', formatMoney(-s.upkeep)) : null,
    s.building ? infoRow('Будівництво', formatMoney(-s.building)) : null,
    infoRow('Купівлі гравців', formatMoney(-(s.transfersIn || 0))));
}

function stadiumCard(game, club, paint) {
  const g = ground(game, club);
  const fill = Math.round(expectedFill(game, club) * 100);
  const setPrice = (level) => { g.priceLevel = level; save(paint); };
  return h('section', { class: 'card' },
    h('h2', {}, `🏟️ ${club.stadium}`),
    h('div', { class: 'info-list' },
      infoRow('Місткість', g.capacity.toLocaleString('uk-UA')),
      infoRow('Квиток', `€${ticketPrice(g)}`),
      infoRow('Очікувана заповненість', `${fill}%`),
      g.last ? infoRow('Останній матч', `${g.last.attendance.toLocaleString('uk-UA')} · ${formatMoney(g.last.income)}`) : null),
    h('p', { class: 'muted small slider-label' }, `Ціни: ${PRICE_LEVELS[g.priceLevel].label}`),
    h('div', { class: 'scale' }, PRICE_LEVELS.map((level, index) => h('button', {
      class: g.priceLevel === index ? 'scale-step selected' : 'scale-step', 'aria-label': `Ціни: ${level.label}`, onClick: () => setPrice(index),
    }, index + 1))),
    h('p', { class: 'muted small' }, 'Дешеві квитки — повний стадіон і підтримка вдома; дорогі — більше грошей, але порожні трибуни.'),
    expansionBlock(game, club, g, paint));
}

function expansionBlock(game, club, g, paint) {
  if (g.build) return h('p', { class: 'small' }, `🏗️ Будуємо +${g.build.seats.toLocaleString('uk-UA')} місць — до ${formatDate(g.build.done, true)}`);
  return h('div', {}, expansionOptions(game, club).map((option) => confirmButton(
    `Розширити на ${option.seats.toLocaleString('uk-UA')} місць · ${formatMoney(option.cost)}`,
    `Підтвердити: ${formatMoney(option.cost)}`,
    () => (startExpansion(game, club, option) ? save(paint, 'Будівництво розпочато (≈ 6 місяців)') : toast('Не вистачає грошей на балансі')),
    'btn-block')));
}

function sponsorCard(game, club, paint) {
  const current = activeSponsor(game, club);
  const year = game.season.startYear;
  const canChoose = !current || (current.auto && game.date < `${year}-10-01`);
  return h('section', { class: 'card' },
    h('h2', {}, '🤝 Спонсор'),
    current ? h('p', {}, `${current.name}: ${formatMoney(current.perSeason)} за сезон${current.until > year ? ` до ${current.until + 1}` : ''}${current.bonus ? ` + бонус ${formatMoney(current.bonus)}` : ''}`) : null,
    canChoose ? [h('p', { class: 'muted small' }, current?.auto ? 'Діє стандартна угода — до 1 жовтня можна обрати іншу.' : 'Обери спонсора на сезон.'),
      sponsorOffers(game, club).map((offer) => h('button', { class: 'btn btn-block answer-btn', onClick: () => { signSponsor(game, club, offer); save(paint, `Угода з ${offer.name}`); } },
        h('strong', {}, `${offer.name} · ${formatMoney(offer.perSeason)}/сезон`), h('span', { class: 'muted small' }, offer.text)))] : null);
}

function facilitiesCard(game, club, paint) {
  const f = facilities(club);
  return h('section', { class: 'card' },
    h('h2', {}, '🏗️ Інфраструктура'),
    Object.entries(FACILITIES).map(([kind, info]) => h('div', { class: 'facility' },
      h('div', { class: 'info-row' }, h('span', {}, info.label), stars(f[kind] * 2)),
      h('p', { class: 'muted small' }, info.hint),
      f.build?.kind === kind ? h('p', { class: 'small' }, `🏗️ Будується рівень ${f[kind] + 1} — до ${formatDate(f.build.done, true)}`)
        : f[kind] < 5 && !f.build ? confirmButton(`Покращити · ${formatMoney(upgradeCost(club, kind))}`, `Підтвердити: ${formatMoney(upgradeCost(club, kind))}`,
          () => (startUpgrade(game, club, kind) ? save(paint, 'Будівництво розпочато') : toast('Не вистачає грошей на балансі')), 'btn-block') : null)),
    h('p', { class: 'muted small' }, 'Кожен рівень понад стартовий коштує утримання щотижня. Одночасно будується один об\'єкт.'));
}
