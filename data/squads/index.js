// Real first-team squads by club id (season 2025/26, after the summer
// window). Clubs missing here get a generated squad; academies are generated
// everywhere. One line per player: Name|nationality|position|born|overall|potential?
// (overall ≈ EA FC rating; attributes follow the position profile).
import eng1 from './eng1.js';
import esp1 from './esp1.js';
import ita1 from './ita1.js';
import ger1 from './ger1.js';
import fra1 from './fra1.js';

export const SQUADS = {};

function register(country, clubs) {
  for (const [short, text] of Object.entries(clubs)) {
    SQUADS[`${country}_${short}`] = text.trim().split('\n').map((line) => {
      const [name, nat, pos, born, ovr, pot] = line.split('|');
      return [name.trim(), nat, pos, Number(born), Number(ovr), pot ? Number(pot) : null];
    });
  }
}

register('ENG', eng1);
register('ESP', esp1);
register('ITA', ita1);
register('GER', ger1);
register('FRA', fra1);
