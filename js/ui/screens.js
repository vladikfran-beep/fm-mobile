// Club tab: club info, next match and the manager.
import { h, toast, notifyError, infoRow } from './dom.js';
import { clubBadge } from './theme.js';
import { stars } from './stars.js';
import { getSession, persist, userClub, clubPlayers } from '../state.js';
import { MODES, MANAGER_ATTRIBUTES } from '../manager.js';
import { overall, ratingToHalfStars } from '../players.js';
import { COUNTRY_BY_ID } from '../../data/index.js';
import { formatSeason } from '../format.js';
import { navigate } from '../router.js';
import { nextMatchDate, userFixtureOn } from '../season/season.js';
import { formatDateWithDay } from '../season/dates.js';
import { compLine, compShort, formPills, roundLabel } from './common.js';
import { formatMoney } from '../economy.js';
import { unreadCount } from '../inbox.js';
import { clubCompetitions, competitionStatus } from '../cups/index.js';
import { competitionsCard } from './competitions.js';
import { honoursCard } from './history.js';
import { expiringContracts } from '../reminders.js';

export function renderClub() {
  const { slot, game } = getSession();
  const club = userClub(game);
  const league = game.leagues[club.leagueId];
  const country = COUNTRY_BY_ID[club.country];
  const firstTeam = clubPlayers(game, club.id).filter((player) => !player.youth);
  const average = Math.round(firstTeam.reduce((sum, player) => sum + overall(player), 0) / firstTeam.length);
  return [
    nextMatchCard(game),
    competitionsCard(game, clubCompetitions(game, club.id).map((comp) => ({ comp, status: competitionStatus(game, comp, club.id) }))),
    contractsAlert(game),
    honoursCard(game, club.id),
    h('section', { class: 'card club-hero' },
      clubBadge(club, 88),
      h('h1', {}, club.name),
      h('p', { class: 'muted' }, `${country.flag} ${league.name}`),
      stars(ratingToHalfStars(club.level)),
      h('p', { class: 'small' }, `Рейтинг клубу: ${club.level}`, changeMark(club.level - (club.prevLevel ?? club.level))),
    ),
    h('section', { class: 'card info-list' },
      infoRow('Стадіон', club.stadium),
      infoRow('Середній рейтинг складу', average),
      infoRow('Сезон', formatSeason(game.season.startYear)),
      infoRow('Слот сейву', `#${slot}`),
    ),
    clubOfficeCard(game, club),
    managerCard(game),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/staff') }, 'Персонал'),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/academy') }, '🎓 Академія'),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/nation') }, game.userNationId ? `🌍 Збірна: ${game.clubs[game.userNationId].name}` : '🌍 Збірні й турніри'),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/career') }, 'Кар\'єра менеджера'),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/awards') }, 'Золотий м\'яч і світові нагороди'),
    h('button', { class: 'btn btn-block', onClick: saveNow }, 'Зберегти зараз'),
  ];
}

// "▲3" / "▼2" for changes since the last off-season.
function changeMark(diff) {
  if (!diff) return null;
  return h('span', { class: diff > 0 ? 'growth-up' : 'growth-down' }, ` ${diff > 0 ? '▲' : '▼'}${Math.abs(diff)} за сезон`);
}

function managerCard(game) {
  const { manager } = game;
  return h('section', { class: 'card info-list' },
    h('h2', { class: 'card-heading' }, manager.name),
    h('p', { class: 'muted small' }, `${MODES[game.mode].label} · репутація ${manager.reputation}`, changeMark(manager.reputation - (manager.prevReputation ?? manager.reputation))),
    MANAGER_ATTRIBUTES.map((attribute) => infoRow(attribute.label, stars(manager.stars[attribute.id]))),
  );
}

async function saveNow() {
  try {
    await persist();
    toast('Збережено');
  } catch (error) {
    notifyError(error);
  }
}

function nextMatchCard(game) {
  if (game.season.finished) return null;
  const date = nextMatchDate(game);
  const fixture = date ? userFixtureOn(game, date) : null;
  const club = game.clubs[game.userClubId];
  const opponent = fixture ? game.clubs[fixture.home === club.id ? fixture.away : fixture.home] : null;
  return h('section', { class: 'card' },
    h('div', { class: 'next-line' },
      h('div', { class: 'list-text' },
        h('strong', {}, opponent ? `${fixture.home === club.id ? 'Вдома' : 'Виїзд'}: ${opponent.name}` : 'Твій клуб відпочиває'),
        fixture ? compLine(game, fixture.comp, `${compShort(game, fixture.comp)} · ${roundLabel(fixture)} · ${formatDateWithDay(fixture.date)}`)
          : h('span', { class: 'muted small' }, date ? formatDateWithDay(date) : ''),
      ),
      formPills(club.recent),
    ),
    h('button', { class: 'btn btn-primary btn-block', onClick: () => navigate('/match') }, 'До матчу'),
  );
}

function clubOfficeCard(game, club) {
  const unread = unreadCount(game);
  return h('section', { class: 'card' },
    h('div', { class: 'next-line' },
      h('div', { class: 'list-text' },
        h('strong', {}, `Баланс ${formatMoney(club.finance.balance)}`),
        h('span', { class: 'muted small' }, `Трансферний бюджет ${formatMoney(club.finance.transferBudget)}`)),
    ),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn', onClick: () => navigate('/finance') }, 'Фінанси'),
      h('button', { class: unread ? 'btn btn-primary' : 'btn', onClick: () => navigate('/inbox') }, unread ? `Пошта (${unread})` : 'Пошта'),
    ),
  );
}

// Players whose contracts end this summer: one tap to the contracts list.
function contractsAlert(game) {
  const players = expiringContracts(game);
  if (!players.length) return null;
  return h('section', { class: 'card' },
    h('p', { class: 'warn' }, `📝 Контракти закінчуються влітку: ${players.length}`),
    h('p', { class: 'muted small' }, players.slice(0, 4).map((p) => p.name).join(', ') + (players.length > 4 ? '…' : '')),
    h('button', { class: 'btn btn-block', onClick: () => navigate('/squad/contracts') }, 'Контракти'));
}
