// Club staff and hiring from the pool of free coaches.
import { h, toast, notifyError } from './dom.js';
import { icon } from './icons.js';
import { stars } from './stars.js';
import { getSession, persist, userClub } from '../state.js';
import { navigate } from '../router.js';
import { STAFF_ROLES, hireStaff } from '../staff.js';
import { nationFlag } from '../../data/nations.js';

export function renderStaff(role) {
  const { game } = getSession();
  const club = userClub(game);
  if (role && STAFF_ROLES.some((item) => item.id === role)) return renderCandidates(game, club, role);
  return [
    h('button', { class: 'btn btn-ghost', onClick: () => navigate('/club') }, icon('back', 20), 'До клубу'),
    h('h1', { class: 'page-title' }, 'Персонал'),
    h('section', { class: 'card card-flush' }, STAFF_ROLES.map((item) => {
      const member = game.staff[club.staff[item.id]];
      return h('button', { class: 'player-row', onClick: () => navigate(`/staff/${item.id}`) },
        h('span', { class: 'player-main' },
          h('strong', {}, item.label),
          h('span', { class: 'muted small' }, member ? `${nationFlag(member.nat)} ${member.name}, ${member.age}` : 'Вакансія')),
        member ? stars(member.stars, 'stars-sm') : null);
    })),
  ];
}

function renderCandidates(game, club, role) {
  const info = STAFF_ROLES.find((item) => item.id === role);
  const current = game.staff[club.staff[role]];
  const candidates = game.staffPool.map((id) => game.staff[id]).filter((member) => member.role === role).sort((a, b) => b.stars - a.stars);
  return [
    h('button', { class: 'btn btn-ghost', onClick: () => navigate('/staff') }, icon('back', 20), 'Персонал'),
    h('h1', { class: 'page-title' }, info.label),
    h('p', { class: 'muted' }, info.hint),
    current ? h('section', { class: 'card' }, h('p', { class: 'muted small' }, 'Зараз'), h('strong', {}, current.name), h('div', {}, stars(current.stars))) : null,
    h('section', { class: 'card card-flush' },
      h('h2', { class: 'card-title' }, 'Вільні кандидати'),
      candidates.length ? candidates.map((member) => h('div', { class: 'player-row' },
        h('span', { class: 'player-main' }, h('strong', {}, `${nationFlag(member.nat)} ${member.name}`), h('span', { class: 'muted small' }, `${member.age} р.`)),
        stars(member.stars, 'stars-sm'),
        h('button', { class: 'btn btn-small', onClick: () => hire(game, club, member) }, 'Найняти'))) : h('p', { class: 'muted center' }, 'Немає вільних кандидатів'),
    ),
  ];
}

async function hire(game, club, member) {
  hireStaff(game, club.id, member.id);
  try {
    await persist();
    toast(`${member.name} у штаті`);
    navigate('/staff');
  } catch (error) {
    notifyError(error);
  }
}
