import { route, startRouter, replaceRoute } from './router.js';
import { getSession, resumeLastSlot } from './state.js';
import { requestPersistentStorage } from './save.js';
import { renderMenu } from './ui/menu.js';
import { renderNewCareer } from './ui/newCareer.js';
import { renderShell } from './ui/shell.js';
import { renderClub, renderMatch, renderCalendar, renderTable } from './ui/screens.js';
import { renderSquad, renderPlayer } from './ui/squad.js';

const GAME_SCREENS = {
  club: renderClub,
  squad: renderSquad,
  match: renderMatch,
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
  route(`/${tab}`, () => gameScreen(tab, render));
}
route('/player', (playerId) => gameScreen('squad', () => renderPlayer(playerId)));

window.__appStarted = true;
requestPersistentStorage();
startRouter('/menu');
