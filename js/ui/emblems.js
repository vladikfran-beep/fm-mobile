// Competition emblems: original marks in each competition's own colours —
// a shield for leagues (one dot per division), a trophy for cups, a medal for
// super cups and a hexagon with a star for the UEFA cups. Not the real logos.
import { brandOf, LEAGUE_BRANDS } from '../../data/brands.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const SHIELD = 'M20 2.5L37 7V22.5C37 33 29.5 40 20 43.5C10.5 40 3 33 3 22.5V7Z';
const SHIELD_HALF = 'M20 2.5L37 7V22.5C37 33 29.5 40 20 43.5Z';
const BOWL = 'M7.5 4H32.5V13.5C32.5 22.5 27 28.5 20 28.5C13 28.5 7.5 22.5 7.5 13.5Z';
const BOWL_HALF = 'M20 4H32.5V13.5C32.5 22.5 27 28.5 20 28.5Z';
const HEX = 'M37.5 23L28.75 38.16H11.25L2.5 23L11.25 7.84H28.75Z';
const HEX_HALF = 'M20 7.84H28.75L37.5 23L28.75 38.16H20Z';
const STAR = 'M20 11.6L20.88 13.99L23.42 14.09L21.43 15.66L22.12 18.11L20 16.7L17.88 18.11L18.57 15.66L16.58 14.09L19.12 13.99Z';

// Monogram position and size by letter count (1, 2, 3, 4+).
const TEXT = {
  league: { y: 27.5, sizes: [15, 14, 9.6, 8] },
  cup: { y: 15.5, sizes: [12, 11, 8.2, 6.8] },
  super: { y: 27, sizes: [13, 11.5, 8.8, 7.2] },
  europe: { y: 26.8, sizes: [13, 11.5, 8.8, 7.2] },
};

function svgEl(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

const part = (d) => svgEl('path', { class: 'em-part', d });
const sheen = (d) => svgEl('path', { class: 'em-sheen', d });

function kindOf(compId) {
  if (LEAGUE_BRANDS[compId]) return 'league';
  if (compId.startsWith('super_')) return 'super';
  if (compId.startsWith('cup_') || compId.startsWith('lcup_')) return 'cup';
  return 'europe';
}

function leagueParts(compId) {
  const tier = Math.min(Number(compId.slice(-1)) || 1, 4);
  const dots = Array.from({ length: tier }, (_, i) =>
    svgEl('circle', { class: 'em-mark', cx: 20 + (i - (tier - 1) / 2) * 4.2, cy: 10, r: 1.35 }));
  return [part(SHIELD), sheen(SHIELD_HALF), svgEl('path', { class: 'em-line', d: 'M3 14H37' }), ...dots];
}

function cupParts() {
  const handles = 'M9 8H5C5 15 7.5 19 12 20M31 8H35C35 15 32.5 19 28 20';
  return [
    svgEl('path', { class: 'em-handle', d: handles }), svgEl('path', { class: 'em-handle-core', d: handles }),
    part('M17.5 28H22.5L23.5 35H16.5Z'),
    part('M11 35H29Q30.5 35 30.5 36.5V41.5Q30.5 43 29 43H11Q9.5 43 9.5 41.5V36.5Q9.5 35 11 35Z'),
    part(BOWL), sheen(BOWL_HALF),
  ];
}

function superParts() {
  return [
    part('M12 2.5H28L24.5 12H15.5Z'), svgEl('path', { class: 'em-line', d: 'M20 2.5V12' }),
    svgEl('circle', { class: 'em-part', cx: 20, cy: 27, r: 15.5 }),
    sheen('M20 11.5A15.5 15.5 0 0 1 20 42.5Z'),
    svgEl('circle', { class: 'em-ring', cx: 20, cy: 27, r: 12 }),
  ];
}

function europeParts() {
  return [part(HEX), sheen(HEX_HALF), svgEl('path', { class: 'em-mark', d: STAR })];
}

const PARTS = { league: leagueParts, cup: cupParts, super: superParts, europe: europeParts };

// `invert` swaps the colours, for an emblem standing on its own colour band.
export function compEmblem(compId, size = 40, { invert = false } = {}) {
  const brand = brandOf(compId);
  if (!brand) return null;
  const kind = kindOf(compId);
  const [c1, c2] = invert ? [...brand.colors].reverse() : brand.colors;
  const svg = svgEl('svg', { class: `comp-emblem em-${kind}`, viewBox: '0 0 40 46', width: size, height: Math.round(size * 1.15), 'aria-hidden': 'true' });
  svg.style.setProperty('--c1', c1);
  svg.style.setProperty('--c2', c2);
  const { y, sizes } = TEXT[kind];
  const text = svgEl('text', { class: 'em-text', x: 20, y, 'font-size': sizes[Math.min([...brand.abbr].length, 4) - 1], 'text-anchor': 'middle', 'dominant-baseline': 'central' });
  text.textContent = brand.abbr;
  svg.append(...PARTS[kind](compId), text);
  return svg;
}
