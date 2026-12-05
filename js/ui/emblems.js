// Competition emblems: original marks in each competition's own colours —
// a shield with the league's pattern (one dot per division), a trophy for
// cups, a medal for super cups and a hexagon with stars for the UEFA cups.
// Not the real logos.
import { brandOf, LEAGUE_BRANDS } from '../../data/brands.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const SHIELD = 'M20 2.5L37 7V22.5C37 33 29.5 40 20 43.5C10.5 40 3 33 3 22.5V7Z';
const BOWL = 'M7.5 4H32.5V13.5C32.5 22.5 27 28.5 20 28.5C13 28.5 7.5 22.5 7.5 13.5Z';
const BOWL_HALF = 'M20 4H32.5V13.5C32.5 22.5 27 28.5 20 28.5Z';
const DISC = 'M20 11.5A15.5 15.5 0 1 1 19.99 11.5Z';
const HEX = 'M37.5 23L28.75 38.16H11.25L2.5 23L11.25 7.84H28.75Z';
const HEX_HALF = 'M20 7.84H28.75L37.5 23L28.75 38.16H20Z';

function star(cx, cy, outer) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? outer * 0.42 : outer;
    const a = (-90 + 36 * i) * (Math.PI / 180);
    return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${points.join('L')}Z`;
}

// Rays fanning up from the shield's tip.
const SUN = Array.from({ length: 7 }, (_, i) => {
  const at = (deg) => { const a = deg * (Math.PI / 180); return `${(20 + 60 * Math.cos(a)).toFixed(1)} ${(44 + 60 * Math.sin(a)).toFixed(1)}`; };
  const mid = -153 + i * 21;
  return `M20 44L${at(mid - 4.5)}L${at(mid + 4.5)}Z`;
}).join('');

// Heraldic patterns on the league shields, drawn in a tone of the second colour.
const MOTIFS = {
  bend: 'M0 0H10L40 34V46H30L0 12Z',
  chief: 'M0 0H40V14H0Z',
  stripes: 'M8 0H13V46H8ZM17.5 0H22.5V46H17.5ZM27 0H32V46H27Z',
  chevron: 'M0 38L20 20L40 38V47L20 29L0 47Z',
  fess: 'M0 21H40V31H0Z',
  quarterly: 'M0 0H20V22H0ZM20 22H40V46H20Z',
  saltire: 'M-1 6L6 -1L41 40L34 47ZM34 -1L41 6L6 47L-1 40Z',
  bars: 'M0 16H40V19H0ZM0 23.5H40V26.5H0ZM0 31H40V34H0Z',
  pale: 'M20 0H40V46H20Z',
  sun: SUN,
};

// Monogram position and size by letter count (1, 2, 3, 4+).
const TEXT = {
  league: { y: 27.5, sizes: [15, 14, 9.6, 8] },
  cup: { y: 15.5, sizes: [12, 11, 8.2, 6.8] },
  super: { y: 27, sizes: [13, 11.5, 8.8, 7.2] },
  europe: { y: 27.6, sizes: [13, 11.5, 8.8, 7.2] },
};

let uid = 0;

function svgEl(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

const path = (cls, d, extra = {}) => svgEl('path', { class: cls, d, ...extra });
const inner = (d, scale) => path('em-inner', d, { transform: `translate(20 23) scale(${scale}) translate(-20 -23)` });

function kindOf(compId) {
  if (LEAGUE_BRANDS[compId]) return 'league';
  if (compId.startsWith('super_')) return 'super';
  if (compId.startsWith('cup_') || compId.startsWith('lcup_')) return 'cup';
  return 'europe';
}

function leagueParts(compId, clip) {
  const tier = Math.min(Number(compId.slice(-1)) || 1, 4);
  const dots = Array.from({ length: tier }, (_, i) =>
    svgEl('circle', { class: 'em-mark', cx: 20 + (i - (tier - 1) / 2) * 4.2, cy: 10, r: 1.35 }));
  return [
    path('em-part', SHIELD),
    path('em-motif', MOTIFS[LEAGUE_BRANDS[compId].motif] || MOTIFS.pale, { 'clip-path': clip }),
    inner(SHIELD, 0.84),
    path('em-line', 'M3 14H37'),
    ...dots,
  ];
}

function cupParts() {
  const handles = 'M9 8H5C5 15 7.5 19 12 20M31 8H35C35 15 32.5 19 28 20';
  return [
    path('em-handle', handles), path('em-handle-core', handles),
    path('em-part', 'M17.5 28H22.5L23.5 35H16.5Z'),
    path('em-part', 'M11 35H29Q30.5 35 30.5 36.5V41.5Q30.5 43 29 43H11Q9.5 43 9.5 41.5V36.5Q9.5 35 11 35Z'),
    path('em-line', 'M13.5 39H26.5'),
    path('em-part', BOWL), path('em-motif', BOWL_HALF),
    path('em-shine', 'M11 7.5C11 15 12.5 20 16 23.5'),
  ];
}

function superParts() {
  return [
    path('em-part', 'M12 2.5H28L24.5 12H15.5Z'), path('em-line', 'M20 2.5V12'),
    path('em-part', DISC),
    path('em-motif', 'M20 11.5A15.5 15.5 0 0 1 20 42.5Z'),
    svgEl('circle', { class: 'em-ring', cx: 20, cy: 27, r: 12.2 }),
    path('em-mark', `${star(20, 18, 1.8)}${star(20, 36.4, 1.8)}`),
  ];
}

function europeParts() {
  return [
    path('em-part', HEX), path('em-motif', HEX_HALF), inner(HEX, 0.8),
    path('em-mark', `${star(20, 15.6, 3.4)}${star(13.6, 17, 1.6)}${star(26.4, 17, 1.6)}`),
  ];
}

const PARTS = { league: leagueParts, cup: cupParts, super: superParts, europe: europeParts };
const OUTLINE = { league: SHIELD, cup: BOWL, super: DISC, europe: HEX };

function monogram(kind, abbr) {
  const { y, sizes } = TEXT[kind];
  const attrs = { x: 20, y, 'font-size': sizes[Math.min([...abbr].length, 4) - 1], 'text-anchor': 'middle', 'dominant-baseline': 'central' };
  const shadow = svgEl('text', { ...attrs, class: 'em-text-shadow', y: y + 0.9 });
  const text = svgEl('text', { ...attrs, class: 'em-text' });
  shadow.textContent = abbr;
  text.textContent = abbr;
  return [shadow, text];
}

// `invert` swaps the colours (an emblem on its own colour band); `glint`
// adds a light that runs across it now and then.
export function compEmblem(compId, size = 40, { invert = false, glint = false } = {}) {
  const brand = brandOf(compId);
  if (!brand) return null;
  const kind = kindOf(compId);
  const [c1, c2] = invert ? [...brand.colors].reverse() : brand.colors;
  const id = `em${uid += 1}`;
  const svg = svgEl('svg', { class: `comp-emblem em-${kind}`, viewBox: '0 0 40 46', width: size, height: Math.round(size * 1.15), 'aria-hidden': 'true' });
  svg.style.setProperty('--c1', c1);
  svg.style.setProperty('--c2', c2);
  const clipPath = svgEl('clipPath', { id });
  clipPath.append(path('', OUTLINE[kind]));
  const defs = svgEl('defs', {});
  defs.append(clipPath);
  svg.append(defs, ...PARTS[kind](compId, `url(#${id})`), ...monogram(kind, brand.abbr));
  if (glint) svg.append(path('em-glint', 'M-16 0H-8L-18 46H-26Z', { 'clip-path': `url(#${id})` }));
  return svg;
}
