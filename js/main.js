import { route, startRouter, replaceRoute } from './router.js';
import { getSession, resumeLastSlot } from './state.js';
import { requestPersistentStorage } from './save.js';
import { renderMenu } from './ui/menu.js';
import { renderNewCareer } from './ui/newCareer.js';
import { renderShell } from './ui/shell.js';
import { renderClub } from './ui/screens.js';
import { renderMatchHub, renderResults } from './ui/matchHub.js';
import { renderLive, renderSummary } from './ui/matchView.js';
import { renderCalendar } from './ui/calendar.js';
import { renderTable } from './ui/table.js';
import { renderSquad, renderPlayer } from './ui/squad.js';

const GAME_SCREENS = {
  club: renderClub,
  squad: renderSquad,
  match: renderMatchHub,
  calendar: renderCalendar,
  table: renderTable,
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
route('/player', (playerId) => gameScreen('squad', () => renderPlayer(playerId)));

window.__appStarted = true;
requestPersistentStorage();
startRouter('/menu');
