import { h, toast, notifyError, confirmButton } from './dom.js';
import { clubBadge, resetAccent } from './theme.js';
import { listSlots, loadSlot, deleteSlot, prepareExport, deliverExport, importToSlot } from '../save.js';
import { setSession, clearSession } from '../state.js';
import { navigate } from '../router.js';
import { formatSeason, formatDateTime, daysSince } from '../format.js';
import { APP_VERSION } from '../version.js';

export async function renderMenu() {
  resetAccent();
  clearSession();
  const slots = await listSlots();
  return h('main', { class: 'page' },
    h('header', { class: 'masthead' },
      h('h1', { class: 'wordmark' }, 'FM Mobile'),
      h('p', { class: 'muted' }, 'Футбольний менеджер: 19 ліг, єврокубки, збірні. Обери слот кар\'єри.')),
    slots.map((meta, index) => (meta ? filledSlot(index + 1, meta) : emptySlot(index + 1))),
    h('p', { class: 'footer-note' }, `Версія ${APP_VERSION} · шрифти Unbounded і Onest (OFL) · прапори Twemoji (CC BY 4.0)`),
  );
}

function emptySlot(slot) {
  return h('section', { class: 'card' },
    h('div', { class: 'slot-head' },
      h('div', { class: 'slot-info' }, h('strong', {}, `Слот ${slot}`), h('span', { class: 'muted small' }, 'Порожній')),
    ),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn btn-primary', onClick: () => navigate(`/new/${slot}`) }, 'Нова кар\'єра'),
      h('button', { class: 'btn', onClick: () => pickImportFile(slot) }, 'Імпорт'),
    ),
  );
}

function filledSlot(slot, meta) {
  return h('section', { class: 'card slot-card', style: { '--c1': meta.clubColors[0], '--c2': meta.clubColors[1] } },
    h('div', { class: 'slot-head' },
      clubBadge({ short: meta.clubShort, colors: meta.clubColors }, 48),
      h('div', { class: 'slot-info' },
        h('strong', {}, meta.clubName),
        h('span', { class: 'muted small' }, `${meta.managerName} · ${formatSeason(meta.seasonStartYear)}`),
      ),
      h('span', { class: 'muted small' }, `#${slot}`),
    ),
    h('p', { class: 'small muted slot-line' }, `Збережено: ${formatDateTime(meta.savedAt)}`),
    backupLine(meta.lastBackupAt),
    h('button', { class: 'btn btn-primary btn-block', onClick: () => continueSlot(slot) }, 'Продовжити'),
    h('div', { class: 'btn-row' },
      exportButton(slot),
      confirmButton('Імпорт', 'Замінити?', () => pickImportFile(slot)),
      confirmButton('Видалити', 'Точно?', () => removeSlot(slot), 'btn-danger'),
    ),
  );
}

function backupLine(lastBackupAt) {
  if (!lastBackupAt) return h('p', { class: 'small warn slot-line' }, 'Бекапу у файл ще не було');
  const days = daysSince(lastBackupAt);
  const text = days === 0 ? 'Бекап: сьогодні' : `Бекап: ${days} дн. тому`;
  return h('p', { class: days >= 7 ? 'small warn slot-line' : 'small muted slot-line' }, text);
}

async function continueSlot(slot) {
  try {
    setSession(slot, await loadSlot(slot));
    navigate('/club');
  } catch (error) {
    notifyError(error);
  }
}

// Two taps: the first prepares the file, the second opens the iOS share sheet
// (it only opens directly from a tap).
function exportButton(slot) {
  let file = null;
  const button = h('button', { class: 'btn', onClick: onTap }, 'Експорт');
  async function onTap() {
    if (file) {
      await deliver();
      return;
    }
    button.disabled = true;
    button.textContent = 'Готую…';
    try {
      file = await prepareExport(slot);
      button.textContent = 'Зберегти';
      button.classList.add('btn-primary');
    } catch (error) {
      button.textContent = 'Експорт';
      notifyError(error);
    } finally {
      button.disabled = false;
    }
  }
  async function deliver() {
    try {
      const outcome = await deliverExport(slot, file);
      if (outcome === 'cancelled') return;
      toast('Сейв експортовано');
      navigate('/menu');
    } catch (error) {
      notifyError(error);
    }
  }
  return button;
}

function pickImportFile(slot) {
  document.getElementById('import-input')?.remove();
  const input = h('input', { id: 'import-input', type: 'file', class: 'hidden' });
  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.remove();
    if (!file) return;
    try {
      await importToSlot(slot, file);
      toast('Сейв імпортовано');
      navigate('/menu');
    } catch (error) {
      notifyError(error);
    }
  });
  document.body.append(input);
  input.click();
}

async function removeSlot(slot) {
  try {
    await deleteSlot(slot);
    toast('Слот очищено');
    navigate('/menu');
  } catch (error) {
    notifyError(error);
  }
}
