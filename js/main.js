import { route, startRouter, replaceRoute } from './router.js';
import { getSession, resumeLastSlot } from './state.js';
import { requestPersistentStorage } from './save.js';
import { setupOffline } from './offline.js';
import { renderMenu } from './ui/menu.js';
import { renderNewCareer } from './ui/newCareer.js';
import { renderShell } from './ui/shell.js';
import { renderClub } from './ui/screens.js';
import { renderMatchHub, renderResults } from './ui/matchHub.js';
import { renderLive, renderSummary } from './ui/matchView.js';
import { renderCalendar } from './ui/calendar.js';
import { renderTable } from './ui/table.js';
import { renderPlayer } from './ui/playerCard.js';
import { renderSquadTab } from './ui/tactics.js';
import { renderStaff } from './ui/staffView.js';
import { renderMarket } from './ui/market.js';
import { renderOffer, renderRenew } from './ui/offer.js';
import { renderFinance } from './ui/finance.js';
import { renderInbox } from './ui/inboxView.js';
import { renderSeasonEnd, renderHistory } from './ui/seasonEnd.js';
import { renderAwards } from './ui/awards.js';
import { renderAcademy } from './ui/academy.js';
import { renderTalk } from './ui/talk.js';
import { renderNation } from './ui/nation.js';
import { renderCompare } from './ui/compare.js';

const GAME_SCREENS = {
  club: renderClub,
  squad: renderSquadTab,
  match: renderMatchHub,
  calendar: renderCalendar,
  table: renderTable,
  market: renderMarket,
};

async function gameScreen(tab, render) {
  if (!getSession() && !(await resumeLastSlot())) {
    replaceRoute('/menu');
    return renderMenu();
  }
  return renderShell(tab, render());
}

route('/menu', renderMenu);
route('/new', renderNewCareer);
for (const [tab, render] of Object.entries(GAME_SCREENS)) {
  route(`/${tab}`, (param) => gameScreen(tab, () => render(param)));
}
route('/live', () => gameScreen('match', renderLive));
route('/summary', () => gameScreen('match', renderSummary));
route('/results', () => gameScreen('match', renderResults));
route('/player', (playerId, section) => gameScreen('squad', () => renderPlayer(playerId, section)));
route('/staff', (role) => gameScreen('club', () => renderStaff(role)));
route('/offer', (id) => gameScreen('market', () => renderOffer(id)));
route('/renew', (id) => gameScreen('squad', () => renderRenew(id)));
route('/season', () => gameScreen('match', renderSeasonEnd));
route('/awards', () => gameScreen('club', renderAwards));
route('/career', () => gameScreen('club', () => renderHistory(getSession().game)));
route('/finance', () => gameScreen('club', renderFinance));
route('/inbox', () => gameScreen('club', () => [renderInbox()]));
route('/academy', () => gameScreen('club', renderAcademy));
route('/talk', (id) => gameScreen('squad', () => renderTalk(id)));
route('/nation', (param) => gameScreen('club', () => renderNation(param)));
route('/compare', (a, b) => gameScreen('squad', () => renderCompare(a, b)));

window.__appStarted = true;
requestPersistentStorage();
setupOffline();
startRouter('/menu');
