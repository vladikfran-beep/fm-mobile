import { h, notifyError } from './dom.js';
import { icon } from './icons.js';
import { clubBadge } from './theme.js';
import { createGame, setSession, startingClubs } from '../state.js';
import { saveSlot, SLOT_COUNT } from '../save.js';
import { navigate, replaceRoute } from '../router.js';
import { renderMenu } from './menu.js';

export function renderNewCareer(param) {
  const slot = Number(param);
  if (!Number.isInteger(slot) || slot < 1 || slot > SLOT_COUNT) {
    replaceRoute('/menu');
    return renderMenu();
  }
  const form = { slot, clubId: null };
  const nameInput = h('input', {
    id: 'manager-name', type: 'text', maxlength: '24', value: 'Менеджер',
    autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done',
  });
  const startButton = h('button', { class: 'btn btn-primary btn-block', disabled: true }, 'Почати кар\'єру');
  const options = clubOptions(form, startButton);
  startButton.addEventListener('click', () => startCareer(form, nameInput, startButton));

  return h('main', { class: 'page' },
    h('button', { class: 'btn btn-ghost', onClick: () => navigate('/menu') }, icon('back', 20), 'Назад'),
    h('h1', {}, 'Нова кар\'єра'),
    h('p', { class: 'muted' }, `Слот ${slot}`),
    h('div', { class: 'field' }, h('label', { for: 'manager-name' }, 'Ім\'я менеджера'), nameInput),
    h('h2', { class: 'section-title' }, 'Обери клуб'),
    h('div', { class: 'club-list' }, options),
    h('div', { class: 'sticky-bottom' }, startButton),
  );
}

function clubOptions(form, startButton) {
  const options = startingClubs().map((club) => {
    const option = h('button', { class: 'club-option' }, clubBadge(club, 40), h('span', {}, club.name));
    option.addEventListener('click', () => {
      form.clubId = club.id;
      options.forEach((other) => other.classList.toggle('selected', other === option));
      startButton.disabled = false;
    });
    return option;
  });
  return options;
}

async function startCareer(form, nameInput, startButton) {
  if (!form.clubId) return;
  const managerName = nameInput.value.trim() || 'Менеджер';
  startButton.disabled = true;
  try {
    const game = createGame(managerName, form.clubId);
    await saveSlot(form.slot, game);
    setSession(form.slot, game);
    navigate('/club');
  } catch (error) {
    startButton.disabled = false;
    notifyError(error);
  }
}
