// Club finances.
import { h, infoRow } from './dom.js';
import { icon } from './icons.js';
import { getSession, userClub } from '../state.js';
import { navigate } from '../router.js';
import { formatMoney, wageBill } from '../economy.js';

export function renderFinance() {
  const { game } = getSession();
  const club = userClub(game);
  const f = club.finance;
  const bill = wageBill(game, club);
  const week = f.lastWeek;
  return [
    h('button', { class: 'btn btn-ghost', onClick: () => navigate('/club') }, icon('back', 20), 'До клубу'),
    h('h1', { class: 'page-title' }, 'Фінанси'),
    h('section', { class: 'card info-list' },
      infoRow('Баланс', h('span', { class: f.balance < 0 ? 'warn' : '' }, formatMoney(f.balance))),
      infoRow('Трансферний бюджет', formatMoney(f.transferBudget)),
      infoRow('Зарплати зараз', `${formatMoney(bill)}/тиж`),
      infoRow('Ліміт зарплат', `${formatMoney(f.wageBudget)}/тиж`),
      infoRow('Дохід за сезон (план)', formatMoney(f.revenue)),
    ),
    week ? h('section', { class: 'card info-list' },
      h('h2', { class: 'card-heading' }, 'Минулий тиждень'),
      infoRow('Дохід', formatMoney(week.income)),
      infoRow('Зарплати', formatMoney(-week.wages)),
      infoRow('Разом', formatMoney(week.income - week.wages)),
    ) : null,
    h('section', { class: 'card info-list' },
      h('h2', { class: 'card-heading' }, 'Цей сезон'),
      infoRow('Доходи', formatMoney(f.season.income + f.season.prizes)),
      infoRow('Зарплати', formatMoney(-f.season.wages)),
      infoRow('Продажі гравців', formatMoney(f.season.transfersOut)),
      infoRow('Купівлі гравців', formatMoney(-f.season.transfersIn)),
    ),
    h('p', { class: 'muted small' }, 'Дохід залежить від ліги й рівня клубу; призові за місце й кубки додаються в кінці сезону. Рада стежить, щоб баланс не пішов глибоко в мінус.'),
  ];
}
