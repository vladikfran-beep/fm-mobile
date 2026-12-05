// Club colours as the accent. Dark club colours are lightened so they stay
// readable on the dark background.
import { h } from './dom.js';
import { brandOf } from '../../data/brands.js';

const DEFAULT_ACCENT = '#47d17f';
const MIN_ACCENT_LUMINANCE = 0.14;

export function clubBadge(club, size = 40) {
  const [background, text] = club.colors;
  return h('span', {
    class: 'badge',
    style: { '--size': `${size}px`, '--c1': background, '--c2': text },
  }, club.short);
}

// Competition emblem: an original monogram shield in the competition's own
// colours (not the real logo). Nothing for competitions without a brand.
export function compEmblem(compId, size = 40) {
  const brand = brandOf(compId);
  if (!brand) return null;
  const [background, text] = brand.colors;
  return h('span', {
    class: `comp-emblem len-${Math.min([...brand.abbr].length, 4)}`,
    style: { '--size': `${size}px`, '--c1': background, '--c2': text },
    'aria-hidden': 'true',
  }, h('b', {}, brand.abbr));
}

// White-shirted clubs (Real, Spurs, Dynamo) use their second colour instead.
// The kit colours themselves are used for the stripes of the club band.
export function applyClubAccent(colors) {
  const [primary, secondary] = colors;
  setAccent(readableAccent(luminance(primary) > 0.8 ? secondary : primary));
  setKit(primary, secondary);
}

export function resetAccent() {
  setAccent(DEFAULT_ACCENT);
  setKit('#1d6b47', '#f2f5ef');
}

function setKit(primary, secondary) {
  const style = document.documentElement.style;
  style.setProperty('--club1', primary);
  style.setProperty('--club2', secondary);
}

function setAccent(color) {
  const style = document.documentElement.style;
  style.setProperty('--accent', color);
  style.setProperty('--accent-text', luminance(color) > 0.45 ? '#0e1116' : '#ffffff');
}

function readableAccent(hex) {
  let color = hex;
  for (let step = 1; luminance(color) < MIN_ACCENT_LUMINANCE && step <= 10; step += 1) {
    color = mixWithWhite(hex, step / 10);
  }
  return color;
}

function toRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mixWithWhite(hex, amount) {
  return `#${toRgb(hex)
    .map((channel) => Math.round(channel + (255 - channel) * amount).toString(16).padStart(2, '0'))
    .join('')}`;
}

function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
