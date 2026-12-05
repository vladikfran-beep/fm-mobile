// Academy: youth staff, youth intake day (scout reports, sign up to three),
// academy players and youngsters in the first team.
import { h, toast, notifyError, setChildren } from './dom.js';
import { stars } from './stars.js';
import { icon } from './icons.js';
import { getSession, persist, clubPlayers } from '../state.js';
import { navigate } from '../router.js';
import { POSITION_SHORT, overall, ageOf, ratingBand, ratingToHalfStars } from '../players.js';
import { nationFlag } from '../../data/nations.js';
import { youthQuality } from '../staff.js';
import { formatDate } from '../season/dates.js';
import { activeIntake, intakeDate, signProspect, closeIntake, MAX_SIGNINGS } from '../academy.js';
import { minutesShare } from '../development.js';
import { growthText } from './playerGrowth.js';

export function renderAcademy() {
  const { game } = getSession();
  const root = h('div', {});
  const paint = () => setChildren(root, 
    h('button', { class: 'btn btn-ghost', onClick: () => history.back() }, icon('back', 20), 'Назад'),
    overviewCard(game),
    intakeCard(game, paint),
    academyPlayers(game),
    youngFirstTeam(game),
  );
  paint();
  return root;
}

function overviewCard(game) {
  const intake = game.youthIntake;
  const done = intake && intake.year === game.season.startYear;
  return h('section', { class: 'card info-list' },
    h('h2', {}, '🎓 Академія'),
    h('div', { class: 'info-row' }, h('span', { class: 'muted' }, 'Якість академії'), stars(Math.round(youthQuality(game, game.userClubId)))),
    h('div', { class: 'info-row' }, h('span', { class: 'muted' }, 'День набору'),
      h('strong', {}, done ? (intake.closed ? 'цього сезону вже був' : 'зараз!') : formatDate(intakeDate(game), true))),
    h('p', { class: 'muted small' }, 'Сильніший молодіжний тренер дає кращих кандидатів і точніші звіти. Гравці академії ростуть і без матчів основи; з ігровим часом — швидше (налаштування «Шанс молоді» у «Склад → На матч»).'),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/staff/youth') }, 'Молодіжний тренер'));
}

function intakeCard(game, paint) {
  const intake = activeIntake(game);
  if (!intake) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, `День академії · підписано ${intake.signed}/${MAX_SIGNINGS}`),
    h('p', { class: 'muted small card-note' }, 'Звіт скаута: потенціал — діапазон зірок. Непідписані гравці підуть.'),
    intake.candidates.map((candidate) => prospectRow(game, candidate, paint)),
    h('div', { class: 'card-note' }, h('button', { class: 'btn btn-block btn-danger', onClick: async () => { closeIntake(game); await persist(); paint(); } }, 'Завершити набір')));
}

function prospectRow(game, candidate, paint) {
  const rating = overall(candidate);
  const { low, high, strength, outlook } = candidate.report;
  const sign = async () => {
    try {
      const player = signProspect(game, candidate.key);
      if (!player) return;
      await persist();
      toast(`${player.name} у академії`);
      paint();
    } catch (error) { notifyError(error); }
  };
  return h('div', { class: 'prospect' },
    h('div', { class: 'prospect-head' },
      h('span', { class: 'pos-badge' }, POSITION_SHORT[candidate.pos]),
      h('span', { class: 'player-main' }, h('strong', {}, candidate.name),
        h('span', { class: 'muted small' }, `${nationFlag(candidate.nat)} ${ageOf(candidate, game.season.startYear)} р. · сильне: ${strength}`)),
      h('span', { class: `rating ${ratingBand(rating)}` }, rating)),
    h('div', { class: 'info-row' }, h('span', { class: 'muted small' }, outlook),
      h('strong', { class: 'nowrap' }, `★ ${starText(low)}${low !== high ? `–${starText(high)}` : ''}`)),
    h('button', { class: 'btn btn-primary btn-block', onClick: sign }, 'Підписати'));
}

function academyPlayers(game) {
  const year = game.season.startYear;
  const players = clubPlayers(game, game.userClubId).filter((p) => p.youth).sort((a, b) => b.pot - a.pot);
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, `Гравці академії · ${players.length}`),
    players.length ? players.map((p) => youthRow(game, p, year, `${ageOf(p, year)} р.`)) : h('p', { class: 'muted card-note' }, 'Академія порожня — чекай на день набору.'),
    h('p', { class: 'muted small card-note' }, 'У 19 років гравці переходять до першої команди.'));
}

function youngFirstTeam(game) {
  const year = game.season.startYear;
  const club = game.clubs[game.userClubId];
  const players = clubPlayers(game, club.id).filter((p) => !p.youth && ageOf(p, year) <= 21).sort((a, b) => b.pot - a.pot);
  if (!players.length) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Молодь у першій команді (до 21)'),
    players.map((p) => youthRow(game, p, year, `${ageOf(p, year)} р. · ${Math.round(minutesShare(club, p) * 100)}% хв`)));
}

// Half-star count as text: 7 → "3,5".
const starText = (half) => String(half / 2).replace('.', ',');

function youthRow(game, player, year, detail) {
  const rating = overall(player);
  return h('button', { class: 'player-row', onClick: () => navigate(`/player/${player.id}/growth`) },
    h('span', { class: 'pos-badge' }, POSITION_SHORT[player.pos]),
    h('span', { class: 'player-main' }, h('strong', {}, player.name),
      h('span', { class: 'muted small' }, `${nationFlag(player.nat)} ${detail} · пот. ★${starText(ratingToHalfStars(player.pot))}`, growthText(player) ? ' · ' : '', growthText(player))),
    h('span', { class: `rating ${ratingBand(rating)}` }, rating));
}
