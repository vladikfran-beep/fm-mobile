// New career wizard: profile → manager stars → country → division → club.
import { h, notifyError, setChildren } from './dom.js';
import { icon } from './icons.js';
import { clubBadge } from './theme.js';
import { compEmblem } from './emblems.js';
import { brandName } from '../../data/brands.js';
import { stars, starStepper } from './stars.js';
import { COUNTRIES, COUNTRY_BY_ID, LEAGUE_BY_ID } from '../../data/index.js';
import {
  MODES, ARCHETYPES, MANAGER_ATTRIBUTES, STAR_MIN, STAR_MAX,
  archetypeStars, starsUsed, matchesArchetype, canManage,
} from '../manager.js';
import { ratingToHalfStars } from '../players.js';
import { createGame, setSession } from '../state.js';
import { saveSlot, SLOT_COUNT } from '../save.js';
import { navigate, replaceRoute } from '../router.js';
import { plural } from '../format.js';
import { renderMenu } from './menu.js';

const STEP_COUNT = 5;

export function renderNewCareer(param) {
  const slot = Number(param);
  if (!Number.isInteger(slot) || slot < 1 || slot > SLOT_COUNT) {
    replaceRoute('/menu');
    return renderMenu();
  }
  const state = {
    slot, step: 0, name: 'Менеджер', mode: 'free', archetype: 'balanced',
    stars: archetypeStars('balanced', 'free'), countryId: null, leagueId: null, clubId: null,
  };
  const root = h('main', { class: 'page' });
  const go = (step) => {
    const stepChanged = step !== state.step;
    state.step = step;
    setChildren(root, ...[STEPS[step](state, go)].flat(Infinity).filter(Boolean));
    if (stepChanged) window.scrollTo(0, 0);
  };
  go(0);
  return root;
}

function stepHeader(state, title, go) {
  const back = () => (state.step === 0 ? navigate('/menu') : go(state.step - 1));
  return [
    h('div', { class: 'wizard-head' },
      h('button', { class: 'btn btn-ghost', onClick: back }, icon('back', 20), 'Назад'),
      h('span', { class: 'muted small' }, `Крок ${state.step + 1} з ${STEP_COUNT}`),
    ),
    h('h1', {}, title),
  ];
}

function bottomButton(label, onClick, disabled = false) {
  return h('div', { class: 'sticky-bottom' },
    h('button', { class: 'btn btn-primary btn-block', disabled, onClick }, label));
}

function listButton({ lead, title, sub, trail, disabled, selected, onClick }) {
  return h('button', { class: selected ? 'list-button selected' : 'list-button', disabled, onClick },
    lead,
    h('span', { class: 'list-text' }, h('strong', {}, title), sub ? h('span', { class: 'muted small' }, sub) : null),
    trail,
  );
}

function stepProfile(state, go) {
  const nameInput = h('input', {
    id: 'manager-name', type: 'text', maxlength: '24', value: state.name,
    autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done',
  });
  nameInput.addEventListener('input', () => { state.name = nameInput.value; });
  return [
    stepHeader(state, 'Нова кар\'єра', go),
    h('p', { class: 'muted' }, `Слот ${state.slot}`),
    h('div', { class: 'field' }, h('label', { for: 'manager-name' }, 'Ім\'я менеджера'), nameInput),
    h('h2', { class: 'section-title' }, 'Режим'),
    h('div', { class: 'list' }, Object.entries(MODES).map(([id, mode]) => listButton({
      title: mode.label,
      sub: mode.text,
      selected: state.mode === id,
      onClick: () => selectMode(state, go, id),
    }))),
    bottomButton('Далі', () => go(1)),
  ];
}

function selectMode(state, go, modeId) {
  if (state.mode !== modeId) {
    state.mode = modeId;
    state.stars = archetypeStars(state.archetype || 'balanced', modeId);
    state.clubId = null;
  }
  go(0);
}

function stepManager(state, go) {
  const pool = MODES[state.mode].pool;
  const used = starsUsed(state.stars);
  const left = ((pool - used) / 2).toLocaleString('uk-UA');
  return [
    stepHeader(state, 'Твій тренер', go),
    h('p', { class: 'muted' }, 'Обери типаж, а потім докрути зірки під себе.'),
    h('div', { class: 'chip-row' }, ARCHETYPES.map((archetype) => h('button', {
      class: state.archetype === archetype.id ? 'chip selected' : 'chip',
      onClick: () => applyArchetype(state, go, archetype.id),
    }, archetype.label))),
    h('section', { class: 'card' },
      h('p', { class: used < pool ? 'small warn' : 'small muted' }, `Вільні зірки: ${left}`),
      MANAGER_ATTRIBUTES.map((attribute) => starStepper({
        label: attribute.label,
        hint: attribute.hint,
        value: state.stars[attribute.id],
        min: STAR_MIN,
        max: STAR_MAX,
        canIncrease: used < pool,
        onChange: (value) => changeStar(state, go, attribute.id, value),
      })),
    ),
    bottomButton('Далі', () => go(2)),
  ];
}

function applyArchetype(state, go, archetypeId) {
  state.archetype = archetypeId;
  state.stars = archetypeStars(archetypeId, state.mode);
  go(1);
}

function changeStar(state, go, attributeId, value) {
  state.stars = { ...state.stars, [attributeId]: value };
  const preset = ARCHETYPES.find((archetype) => matchesArchetype(state.stars, archetype.id, state.mode));
  state.archetype = preset ? preset.id : null;
  go(1);
}

function availableClubs(state, leagueIds) {
  const reputation = MODES[state.mode].reputation;
  return leagueIds
    .flatMap((id) => LEAGUE_BY_ID[id].clubs)
    .filter((club) => canManage(state.mode, reputation, club.level));
}

function scratchNote(state) {
  if (state.mode !== 'scratch') return null;
  return h('p', { class: 'note' }, 'Режим «З нуля»: тебе візьмуть лише скромні клуби. Більші покличуть, коли виросте репутація.');
}

function stepCountry(state, go) {
  return [
    stepHeader(state, 'Країна', go),
    scratchNote(state),
    h('div', { class: 'list' }, COUNTRIES.map((country) => {
      const available = availableClubs(state, country.leagueIds).length;
      const divisions = country.leagueIds.length;
      return listButton({
        lead: h('span', { class: 'flag' }, country.flag),
        title: country.name,
        sub: `${divisions} ${plural(divisions, ['дивізіон', 'дивізіони', 'дивізіонів'])} · ${available} ${plural(available, ['клуб', 'клуби', 'клубів'])}`,
        disabled: available === 0,
        onClick: () => { state.countryId = country.id; go(3); },
      });
    })),
  ];
}

function stepLeague(state, go) {
  const country = COUNTRY_BY_ID[state.countryId];
  return [
    stepHeader(state, `${country.flag} ${country.name}`, go),
    scratchNote(state),
    h('div', { class: 'list' }, country.leagueIds.map((id) => {
      const league = LEAGUE_BY_ID[id];
      const available = availableClubs(state, [id]).length;
      const total = league.clubs.length;
      return listButton({
        lead: compEmblem(id, 34) || h('span', { class: 'tier' }, league.tier),
        title: brandName(id, league.name),
        sub: `${league.tier}-й дивізіон · ${state.mode === 'free' ? `${total} ${plural(total, ['клуб', 'клуби', 'клубів'])}` : `доступно ${available} з ${total}`}`,
        disabled: available === 0,
        onClick: () => { state.leagueId = id; state.clubId = null; go(4); },
      });
    })),
  ];
}

function stepClub(state, go) {
  const league = LEAGUE_BY_ID[state.leagueId];
  const reputation = MODES[state.mode].reputation;
  const clubs = [...league.clubs].sort((a, b) => b.level - a.level || a.name.localeCompare(b.name, 'uk'));
  const startButton = h('button', { class: 'btn btn-primary btn-block', disabled: !state.clubId }, startLabel(state));
  startButton.addEventListener('click', () => startCareer(state, startButton));
  return [
    stepHeader(state, brandName(league.id, league.name), go),
    h('p', { class: 'muted small' }, 'Зірки показують загальний рівень клубу.'),
    h('div', { class: 'list' }, clubs.map((club) => {
      const allowed = canManage(state.mode, reputation, club.level);
      return listButton({
        lead: clubBadge(club, 40),
        title: club.name,
        sub: allowed ? club.stadium : 'Поки що не візьмуть',
        trail: stars(ratingToHalfStars(club.level), 'stars-sm'),
        disabled: !allowed,
        selected: club.id === state.clubId,
        onClick: () => { state.clubId = club.id; go(4); },
      });
    })),
    h('div', { class: 'sticky-bottom' }, startButton),
  ];
}

function startLabel(state) {
  if (!state.clubId) return 'Обери клуб';
  const club = LEAGUE_BY_ID[state.leagueId].clubs.find((item) => item.id === state.clubId);
  return `Почати: ${club.name}`;
}

async function startCareer(state, button) {
  if (!state.clubId) return;
  button.disabled = true;
  button.textContent = 'Створюю світ…';
  // Let the button repaint before the heavy world generation starts.
  await new Promise((resolve) => setTimeout(resolve, 30));
  try {
    const game = createGame({
      managerName: state.name.trim() || 'Менеджер',
      mode: state.mode,
      archetype: state.archetype,
      stars: state.stars,
      clubId: state.clubId,
    });
    await saveSlot(state.slot, game);
    setSession(state.slot, game);
    navigate('/club');
  } catch (error) {
    button.disabled = false;
    button.textContent = startLabel(state);
    notifyError(error);
  }
}

const STEPS = [stepProfile, stepManager, stepCountry, stepLeague, stepClub];
