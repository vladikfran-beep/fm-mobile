import { icon } from './icons.js';

// h('button', { class: 'btn', onClick: fn }, 'Text', childNode, [moreNodes])
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'class') {
      el.className = value;
    } else if (key === 'style') {
      for (const [name, styleValue] of Object.entries(value)) el.style.setProperty(name, styleValue);
    } else {
      el.setAttribute(key, value === true ? '' : value);
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
  return el;
}

let toastTimer = null;

export function toast(message, kind = 'info') {
  document.querySelector('.toast')?.remove();
  const el = h('div', { class: kind === 'error' ? 'toast error' : 'toast', role: 'status' }, message);
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), kind === 'error' ? 4000 : 2200);
}

export function notifyError(error) {
  console.error(error);
  toast(error?.message || String(error), 'error');
}

// Destructive actions need two taps: first tap arms the button for 3 s.
export function confirmButton(label, confirmLabel, action, extraClass = '') {
  let timer = null;
  const button = h('button', { class: `btn ${extraClass}`.trim(), onClick: onTap }, label);
  function disarm() {
    clearTimeout(timer);
    timer = null;
    button.textContent = label;
    button.classList.remove('armed');
  }
  function onTap() {
    if (timer) {
      disarm();
      action();
      return;
    }
    button.textContent = confirmLabel;
    button.classList.add('armed');
    timer = setTimeout(disarm, 3000);
  }
  return button;
}

export function infoRow(label, value) {
  return h('div', { class: 'info-row' }, h('span', { class: 'muted' }, label), h('strong', {}, value));
}

export function emptyState(iconName, title, text) {
  return h('section', { class: 'card empty' },
    h('div', { class: 'empty-icon' }, icon(iconName, 40)),
    h('h2', {}, title),
    h('p', { class: 'muted' }, text),
  );
}

// replaceChildren that skips null / false entries and flattens arrays (a
// bare null would otherwise be rendered as the text "null").
export function setChildren(el, ...children) {
  el.replaceChildren(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
}
