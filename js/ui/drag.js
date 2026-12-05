// Drag and drop for the lineup: hold a finger on a player (phone) or press
// and move the mouse (PC), carry him over another place and let go.
// Sources carry data-drag="<key>", places to drop on carry data-drop="<key>".
const HOLD_MS = 260;
const MOVE_PX = 8;

let state = null;
let suppressClick = false;

// A click that ends a drag must not also select the slot under it.
export function dragJustEnded() {
  if (!suppressClick) return false;
  suppressClick = false;
  return true;
}

function targetAt(x, y) {
  const el = document.elementFromPoint(x, y);
  return el ? el.closest('[data-drop]') : null;
}

function begin(source, x, y) {
  const ghost = source.cloneNode(true);
  ghost.classList.add('drag-ghost');
  ghost.removeAttribute('style');
  document.body.append(ghost);
  source.classList.add('drag-source');
  state = { ...state, ghost, source, dragging: true, over: null };
  move(x, y);
  navigator.vibrate?.(12);
}

function move(x, y) {
  if (!state?.dragging) return;
  state.ghost.style.transform = `translate(${x}px, ${y}px) translate(-50%, -60%)`;
  const over = targetAt(x, y);
  if (over === state.over) return;
  state.over?.classList.remove('drop-over');
  if (over && over !== state.source) over.classList.add('drop-over');
  state.over = over;
}

function finish(x, y) {
  if (!state) return;
  const { dragging, ghost, source, onDrop, key, timer } = state;
  clearTimeout(timer);
  state.over?.classList.remove('drop-over');
  ghost?.remove();
  source?.classList.remove('drag-source');
  state = null;
  if (!dragging) return;
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 60);
  const target = targetAt(x, y);
  if (target && target.dataset.drop !== key) onDrop(key, target.dataset.drop);
}

function onPointerDown(event, el, onDrop) {
  if (event.pointerType === 'touch' || event.button !== 0) return;
  state = { key: el.dataset.drag, onDrop, x: event.clientX, y: event.clientY, dragging: false, pending: el };
}

function onTouchStart(event, el, onDrop) {
  const touch = event.touches[0];
  state = { key: el.dataset.drag, onDrop, x: touch.clientX, y: touch.clientY, dragging: false, pending: el };
  state.timer = setTimeout(() => { if (state && !state.dragging) begin(el, state.x, state.y); }, HOLD_MS);
}

// Makes `el` draggable; `onDrop(fromKey, toKey)` applies the move.
export function draggable(el, onDrop) {
  el.addEventListener('pointerdown', (event) => onPointerDown(event, el, onDrop));
  el.addEventListener('touchstart', (event) => onTouchStart(event, el, onDrop), { passive: true });
  el.addEventListener('contextmenu', (event) => event.preventDefault());
  return el;
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointermove', (event) => {
    if (!state || event.pointerType === 'touch') return;
    if (!state.dragging && Math.hypot(event.clientX - state.x, event.clientY - state.y) > MOVE_PX) begin(state.pending, event.clientX, event.clientY);
    move(event.clientX, event.clientY);
  });
  document.addEventListener('pointerup', (event) => { if (state && event.pointerType !== 'touch') finish(event.clientX, event.clientY); });
  document.addEventListener('touchmove', (event) => {
    if (!state) return;
    const touch = event.touches[0];
    if (state.dragging) { event.preventDefault(); move(touch.clientX, touch.clientY); return; }
    // Moving before the hold time means the finger is scrolling the page.
    if (Math.hypot(touch.clientX - state.x, touch.clientY - state.y) > MOVE_PX) { clearTimeout(state.timer); state = null; }
  }, { passive: false });
  document.addEventListener('touchend', (event) => {
    if (!state) return;
    const touch = event.changedTouches[0];
    if (state.dragging) event.preventDefault();
    finish(touch.clientX, touch.clientY);
  }, { passive: false });
  document.addEventListener('touchcancel', () => finish(-1, -1));
}
