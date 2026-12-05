// Star ratings in half steps: value 1..10 = 0.5★..5★.
import { h } from './dom.js';

export function stars(value, extraClass = '') {
  const label = `${value / 2} з 5`;
  return h('span', { class: `stars ${extraClass}`.trim(), role: 'img', 'aria-label': label },
    h('span', { class: 'stars-bg' }, '★★★★★'),
    h('span', { class: 'stars-fg', style: { '--fill': `${value * 10}%` } }, '★★★★★'),
  );
}

// Row with − [★★★] + for editing a value inside a shared pool.
export function starStepper({ label, hint, value, min, max, canIncrease, onChange }) {
  return h('div', { class: 'stepper-row' },
    h('div', { class: 'stepper-text' },
      h('strong', {}, label),
      h('span', { class: 'muted small' }, hint),
      stars(value),
    ),
    h('div', { class: 'stepper-buttons' },
      h('button', { class: 'icon-btn', 'aria-label': `${label}: менше`, disabled: value <= min, onClick: () => onChange(value - 1) }, '−'),
      h('button', { class: 'icon-btn', 'aria-label': `${label}: більше`, disabled: value >= max || !canIncrease, onClick: () => onChange(value + 1) }, '+'),
    ),
  );
}
