// Club crests: original heraldry built from each club's own colours. The
// shape, the division of the field and the symbol are picked from the club's
// code, so a club always gets the same crest. Not the clubs' real crests.
const SVG_NS = 'http://www.w3.org/2000/svg';

const SHAPES = [
  'M4 4H36V20C36 32 29 40 20 44C11 40 4 32 4 20Z',
  'M4 4H36V30Q36 36 30 38L20 44L10 38Q4 36 4 30Z',
  'M20 5.5A17.5 17.5 0 1 1 19.99 5.5Z',
  'M4 7Q12 2 20 6Q28 2 36 7V22C36 33 29 40 20 44C11 40 4 33 4 22Z',
  'M20 3.5A15.5 19.5 0 1 1 19.99 3.5Z',
  'M9 4H31Q36 4 36 9V35Q36 42 29 42H11Q4 42 4 35V9Q4 4 9 4Z',
];

// Field divisions in the second colour over the first.
const FIELDS = [
  '',
  'M20 0H40V46H20Z',
  'M0 0H11L40 31V46H29L0 15Z',
  'M8 0H14V46H8ZM20 0H26V46H20ZM32 0H38V46H32Z',
  'M0 10H40V16H0ZM0 22H40V28H0ZM0 34H40V40H0Z',
  'M0 0H20V23H0ZM20 23H40V46H20Z',
  'M0 32L20 17L40 32V42L20 27L0 42Z',
  'M0 0H40V13H0Z',
  'M0 23H40V46H0Z',
];
const PLAIN = new Set([0, 7]);

function star(cx, cy, outer) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? outer * 0.42 : outer;
    const a = (-90 + 36 * i) * (Math.PI / 180);
    return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${points.join('L')}Z`;
}

// Symbols centred on (20, 24), drawn in `ink`.
const CHARGES = [
  (ink) => `<path d="${star(20, 24, 6.8)}" fill="${ink}"/>`,
  (ink, bg) => `<circle cx="20" cy="24" r="6.4" fill="${ink}"/><path d="M20 20.6L23.2 22.9L22 26.6H18L16.8 22.9Z" fill="${bg}"/>`,
  (ink) => `<path d="M22.5 15.5L15 26H20L17.5 33L25.5 21.5H20.5Z" fill="${ink}"/>`,
  (ink) => `<path d="M14.5 32V21H16.5V18.5H18.5V21H21.5V18.5H23.5V21H25.5V32H22.2V28H17.8V32Z" fill="${ink}"/>`,
  (ink) => `<path d="M12.5 20.5q1.9-2.2 3.8 0t3.7 0t3.7 0t3.8 0M12.5 24.5q1.9-2.2 3.8 0t3.7 0t3.7 0t3.8 0M12.5 28.5q1.9-2.2 3.8 0t3.7 0t3.7 0t3.8 0" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round"/>`,
  (ink) => `<path d="M20 16L26.5 24L20 32L13.5 24Z" fill="${ink}"/>`,
  (ink) => `<path d="${star(20, 20, 3.6)}${star(14.2, 27.5, 3.2)}${star(25.8, 27.5, 3.2)}" fill="${ink}"/>`,
  (ink) => `<circle cx="20" cy="24" r="5.6" fill="none" stroke="${ink}" stroke-width="2.4"/><circle cx="20" cy="24" r="1.7" fill="${ink}"/>`,
  (ink) => `<path d="M13 29L20 19.5L27 29M13 33L20 23.5L27 33" fill="none" stroke="${ink}" stroke-width="2.3" stroke-linejoin="round"/>`,
];

function hash(text) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value >>> 0;
}

const esc = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

let uid = 0;
const cache = new Map();

// The crest's inner markup; ids are filled in per copy.
function crestMarkup(short, c1, c2, ribbon) {
  const key = `${short}|${c1}|${c2}|${ribbon}`;
  if (cache.has(key)) return cache.get(key);
  const seed = hash(`${short}|${c1}|${c2}`);
  const shape = SHAPES[seed % SHAPES.length];
  const field = (seed >>> 4) % FIELDS.length;
  const charge = CHARGES[(seed >>> 9) % CHARGES.length];
  const onPlain = PLAIN.has(field);
  const parts = [
    `<defs><clipPath id="§"><path d="${shape}"/></clipPath></defs>`,
    `<path d="${shape}" fill="${c1}" stroke="${c2}" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke"/>`,
    FIELDS[field] ? `<path d="${FIELDS[field]}" fill="${c2}" clip-path="url(#§)"/>` : '',
    `<path d="${shape}" fill="none" stroke="${c2}" stroke-width="0.9" opacity="0.5" transform="translate(20 23) scale(0.85) translate(-20 -23)"/>`,
    `<path d="M0 0H20V46H0Z" fill="#fff" opacity="0.07" clip-path="url(#§)"/>`,
    onPlain ? '' : `<circle cx="20" cy="24" r="9.6" fill="${c1}" stroke="${c2}" stroke-width="1.6"/>`,
    charge(c2, c1),
    ribbon ? `<path d="M2 35H38L35.5 38.5L38 42H2L4.5 38.5Z" fill="${c2}" stroke="${c1}" stroke-width="0.8"/><text x="20" y="38.7" font-size="4.6" text-anchor="middle" dominant-baseline="central" fill="${c1}" class="crest-text">${esc(short)}</text>` : '',
  ];
  const markup = parts.join('');
  cache.set(key, markup);
  return markup;
}

export function clubCrest(club, size = 40) {
  const [c1, c2] = club.colors.map(esc);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 40 46');
  svg.setAttribute('class', 'badge crest');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.setProperty('--size', `${size}px`);
  const id = `cr${uid += 1}`;
  svg.innerHTML = crestMarkup(club.short || '', c1, c2, size >= 56).replaceAll('§', id);
  return svg;
}
