// Game frame: top bar with the user's club and the bottom tab bar (a side
// bar on wide screens).
import { h, notifyError } from './dom.js';
import { icon } from './icons.js';
import { clubBadge, applyClubAccent } from './theme.js';
import { getSession, persist } from '../state.js';
import { navigate } from '../router.js';
import { formatSeason } from '../format.js';
import { formatDate } from '../season/dates.js';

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
    tabBar(activeTab),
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

function tabBar(activeTab) {
  return h('nav', { class: 'tabbar' },
    TABS.map((tab) => h('button', {
      class: tab.id === activeTab ? 'tab active' : 'tab',
      'aria-current': tab.id === activeTab ? 'page' : null,
      onClick: () => navigate(`/${tab.id}`),
    }, icon(tab.id), h('span', {}, tab.label))),
  );
}

async function exitToMenu() {
  try {
    await persist();
    navigate('/menu');
  } catch (error) {
    notifyError(error);
  }
}
