// World awards: the season's winners, the Ballon d'Or top 30 and the history.
import { h } from './dom.js';
import { clubBadge } from './theme.js';
import { navigate } from '../router.js';
import { getSession } from '../state.js';
import { formatSeason } from '../format.js';
import { worldAwards, AWARD_NAMES } from '../season/worldAwards.js';
import { nationFlag } from '../../data/nations.js';

const ORDER = ['ballon', 'kopa', 'yashin', 'muller', 'shoe', 'goldenBoy', 'bestPlayer', 'bestGk', 'cruyff', 'bestCoach', 'club', 'ukraine'];

function detail(key, award) {
  if (key === 'muller') return `${award.goals} ⚽`;
  if (key === 'shoe') return `${award.lgGoals ?? award.goals} ⚽ · ${award.points} оч.`;
  return award.rating ? award.rating.toFixed(2).replace('.', ',') : '';
}

const game = () => getSession().game;

function winnerRow(g, label, { name, clubId, id, nat }, extra, mine) {
  const club = g.clubs[clubId];
  const open = id && g.players[id] ? () => navigate(`/player/${id}`) : null;
  return h(open ? 'button' : 'div', { class: mine ? 'player-row mine' : 'player-row', onClick: open },
    club ? clubBadge(club, 26) : null,
    h('span', { class: 'player-main' },
      h('strong', {}, `${nat ? `${nationFlag(nat)} ` : ''}${name}`),
      h('span', { class: 'muted small' }, `${label}${club ? ` · ${club.name}` : ''}`)),
    extra ? h('strong', {}, extra) : null);
}

function rowFor(g, key, awards) {
  const award = awards[key];
  if (!award) return null;
  if (key === 'ballon') {
    const [first] = award;
    return first ? winnerRow(g, `🏆 ${AWARD_NAMES.ballon}`, first, detail(key, first), first.clubId === g.userClubId) : null;
  }
  if (key === 'club') {
    const club = g.clubs[award];
    return winnerRow(g, AWARD_NAMES.club, { name: club.name, clubId: award }, '', award === g.userClubId);
  }
  if (key === 'cruyff' || key === 'bestCoach') return winnerRow(g, AWARD_NAMES[key], award, '', award.user);
  return winnerRow(g, AWARD_NAMES[key], award, detail(key, award), award.clubId === g.userClubId);
}

export function worldAwardsCard(g, awards, title = 'Світові нагороди', withLink = true) {
  if (!awards) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, `${title} · ${formatSeason(awards.year)}`),
    ORDER.map((key) => rowFor(g, key, awards)),
    withLink ? h('button', { class: 'btn btn-block', onClick: () => navigate('/awards') }, 'Рейтинг «Золотого м\'яча» та історія') : null);
}

function ballonRanking(g, awards) {
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, `${AWARD_NAMES.ballon} ${formatSeason(awards.year)}: топ-30`),
    awards.ballon.map((entry, index) => {
      const club = g.clubs[entry.clubId];
      return h('button', { class: entry.clubId === g.userClubId ? 'player-row mine' : 'player-row', onClick: () => g.players[entry.id] && navigate(`/player/${entry.id}`) },
        h('span', { class: 'pos-badge' }, index + 1),
        h('span', { class: 'player-main' }, h('strong', {}, `${nationFlag(entry.nat)} ${entry.name}`),
          h('span', { class: 'muted small' }, `${club ? club.name : ''} · ${entry.goals} ⚽`)),
        club ? clubBadge(club, 24) : null);
    }));
}

function historyCard(g, seasons) {
  if (!seasons.length) return null;
  return h('section', { class: 'card card-flush' },
    h('h2', { class: 'card-title' }, 'Історія нагород'),
    seasons.map((awards) => h('div', { class: 'player-row' },
      h('span', { class: 'player-main' },
        h('strong', {}, `${formatSeason(awards.year)} · 🏆 ${awards.ballon[0]?.name || '—'}`),
        h('span', { class: 'muted small' }, [
          awards.kopa && `Копа: ${awards.kopa.name}`, awards.yashin && `Яшин: ${awards.yashin.name}`,
          awards.muller && `Мюллер: ${awards.muller.name} (${awards.muller.goals})`, `Кройф: ${awards.cruyff.name}`,
        ].filter(Boolean).join(' · '))))));
}

export function renderAwards() {
  const g = game();
  const recorded = [...(g.records?.world || [])].reverse();
  const current = worldAwards(g);
  const latest = current && recorded[0]?.year !== current.year ? current : recorded[0];
  if (!latest) {
    return h('section', { class: 'card empty' }, h('h2', {}, 'Нагороди ще не вручали'),
      h('p', { class: 'muted' }, 'Золотий м\'яч та інші світові нагороди визначаються після завершення сезону.'));
  }
  return [
    worldAwardsCard(g, latest, 'Світові нагороди', false),
    ballonRanking(g, latest),
    historyCard(g, recorded.filter((awards) => awards !== latest)),
  ];
}
