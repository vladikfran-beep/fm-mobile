// Scouting: choose the region, sign youngsters the scout found, see the
// region's best young talents.
import { h, toast, notifyError, setChildren } from './dom.js';
import { stars } from './stars.js';
import { getSession, persist } from '../state.js';
import { navigate } from '../router.js';
import { POSITION_SHORT, overall, ageOf, ratingBand, ratingToHalfStars } from '../players.js';
import { nationFlag, nationName } from '../../data/nations.js';
import { formatMoney } from '../economy.js';
import { formatDate } from '../season/dates.js';
import { staffStars } from '../staff.js';
import { REGIONS, scouting, setRegion, signFind, regionTalents } from '../scouting.js';

export function scoutView(game) {
  const root = h('div', {});
  const paint = () => setChildren(root, regionCard(game, paint), findsCard(game, paint), talentsCard(game));
  paint();
  return root;
}

async function save(paint, text) {
  if (text) toast(text);
  paint();
  try { await persist(); } catch (error) { notifyError(error); }
}

function regionCard(game, paint) {
  const s = scouting(game);
  return h('section', { class: 'card' },
    h('h2', {}, '🔭 Скаутська мережа'),
    h('div', { class: 'info-row' }, h('span', { class: 'muted' }, 'Головний скаут'), stars(staffStars(game, game.userClubId, 'scout'))),
    h('p', { class: 'muted small' }, s.region
      ? `Працює в регіоні «${REGIONS[s.region].label}». Раз на місяць — звіт про молодих гравців; через місяць роботи потенціал гравців регіону видно точно.`
      : 'Обери регіон — скаут шукатиме там молодих гравців для академії.'),
    h('div', { class: 'chip-row' }, Object.entries(REGIONS).map(([id, region]) => h('button', {
      class: s.region === id ? 'chip selected' : 'chip',
      onClick: () => { setRegion(game, id); save(paint, `Скаут вирушив: ${region.label}`); },
    }, region.label))),
    s.known.length ? h('p', { class: 'muted small' }, `Досліджено: ${s.known.map((id) => REGIONS[id].label).join(', ')}`) : null);
}

function findsCard(game, paint) {
  const finds = scouting(game).finds;
  if (!finds.length) return null;
  const year = game.season.startYear;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, `Знахідки скаута · ${finds.length}`),
    finds.map((find) => h('div', { class: 'prospect' },
      h('div', { class: 'prospect-head' },
        h('span', { class: 'pos-badge' }, POSITION_SHORT[find.pos]),
        h('span', { class: 'player-main' }, h('strong', {}, find.name),
          h('span', { class: 'muted small' }, `${nationFlag(find.nat)} ${nationName(find.nat)} · ${ageOf(find, year)} р.`)),
        h('span', { class: `rating ${ratingBand(overall(find))}` }, overall(find))),
      h('div', { class: 'info-row' }, h('span', { class: 'muted small' }, `Пропозиція діє до ${formatDate(find.until)}`), stars(find.stars)),
      h('button', { class: 'btn btn-primary btn-block', onClick: () => sign(game, find, paint) }, `Підписати в академію · ${formatMoney(find.fee)}`))));
}

function sign(game, find, paint) {
  const result = signFind(game, find.key);
  if (result.status === 'signed') save(paint, `${result.player.name} у твоїй академії`);
  else toast(result.status === 'budget' ? 'Не вистачає трансферного бюджету' : 'Гравець уже недоступний');
}

function talentsCard(game) {
  const region = scouting(game).region;
  if (!region) return null;
  const year = game.season.startYear;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Найкращі молоді таланти регіону'),
    regionTalents(game, region).map((p) => h('button', { class: 'player-row', onClick: () => navigate(`/player/${p.id}`) },
      h('span', { class: 'pos-badge' }, POSITION_SHORT[p.pos]),
      h('span', { class: 'player-main' }, h('strong', {}, `${nationFlag(p.nat)} ${p.name}`),
        h('span', { class: 'muted small' }, `${game.clubs[p.clubId].name} · ${ageOf(p, year)} р. · пот. ★${String(ratingToHalfStars(p.pot) / 2).replace('.', ',')}`)),
      h('span', { class: `rating ${ratingBand(overall(p))}` }, overall(p)))));
}
