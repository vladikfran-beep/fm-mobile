// Game frame: top bar with the user's club and the bottom tab bar (a side
// bar on wide screens).
import { h, notifyError } from './dom.js';
import { icon } from './icons.js';
import { clubBadge, applyClubAccent } from './theme.js';
import { getSession, persist } from '../state.js';
import { navigate } from '../router.js';
import { formatSeason } from '../format.js';
import { formatDate } from '../season/dates.js';
import { unreadCount } from '../inbox.js';
import { clubCompetitions } from '../cups/index.js';

const TABS = [
  { id: 'club', label: 'Клуб' },
  { id: 'squad', label: 'Склад' },
  { id: 'match', label: 'Матч' },
  { id: 'calendar', label: 'Календар' },
  { id: 'table', label: 'Таблиця' },
  { id: 'market', label: 'Ринок' },
];

// options.grid: on wide screens the cards flow in two columns (dashboards).
export function renderShell(activeTab, content, options = {}) {
  const { game } = getSession();
  const club = game.clubs[game.userClubId];
  applyClubAccent(club.colors);
  return h('div', { class: 'app-shell' },
    topBar(game, club),
    h('main', { class: options.grid ? 'content grid' : 'content' }, content),
    tabBar(activeTab, game),
  );
}

function topBar(game, club) {
  return h('header', { class: 'topbar' },
    clubBadge(club, 36),
    h('div', { class: 'topbar-title' },
      h('strong', {}, club.name),
      h('span', {}, `${formatDate(game.date, true)} · ${formatSeason(game.season.startYear)}`),
    ),
    h('button', { class: 'icon-btn', 'aria-label': 'Головне меню', onClick: exitToMenu }, icon('menu')),
  );
}

// Bottom bar on phones; on wide screens a side bar where every section
// also lists its pages (sub-links are hidden on phones).
function tabBar(activeTab, game) {
  const current = location.hash.replace(/^#/, '') || '/club';
  return h('nav', { class: 'tabbar' },
    TABS.map((tab) => [
      h('button', {
        class: tab.id === activeTab ? 'tab active' : 'tab',
        'aria-current': tab.id === activeTab ? 'page' : null,
        onClick: () => navigate(`/${tab.id}`),
      }, icon(tab.id), h('span', {}, tab.label)),
      h('div', { class: 'side-sub' }, subLinks(game, tab.id).map(([path, label]) => h('button', {
        class: current === path ? 'side-link active' : 'side-link',
        onClick: () => navigate(path),
      }, label))),
    ]),
  );
}

function subLinks(game, tab) {
  const unread = unreadCount(game);
  const comps = clubCompetitions(game, game.userClubId).map((comp) => [`/table/${comp.id}`, comp.name]);
  return {
    club: [['/club', 'Огляд'], ['/inbox', unread ? `Пошта (${unread})` : 'Пошта'], ['/finance', 'Фінанси'], ['/staff', 'Персонал'],
      ['/academy', 'Академія'], ['/nation', game.userNationId ? `Збірна: ${game.clubs[game.userNationId].name}` : 'Збірні й турніри'],
      ['/career', 'Кар\'єра менеджера'], ['/awards', 'Нагороди']],
    squad: [['/squad', 'Гравці'], ['/squad/stats', 'Статистика'], ['/squad/contracts', 'Контракти'], ['/squad/loans', 'Оренди'], ['/squad/lineup', 'На матч'],
      ['/squad/tactics', 'Тактика'], ['/squad/training', 'Тренування']],
    match: [['/match', 'Наступний матч'], ['/results', 'Результати дня'], ['/summary', 'Звіт про матч']],
    table: [['/table', 'Моя ліга'], ...comps, ['/table/uefa', 'Коефіцієнти УЄФА']],
    market: [['/market', 'Пошук'], ['/market/deals', 'Переговори'], ['/market/offers', 'Вхідні пропозиції'], ['/market/free', 'Вільні агенти'],
      ['/market/scout', 'Скаутинг'], ['/market/news', 'Трансфери']],
  }[tab] || [];
}

async function exitToMenu() {
  try {
    await persist();
    navigate('/menu');
  } catch (error) {
    notifyError(error);
  }
}
