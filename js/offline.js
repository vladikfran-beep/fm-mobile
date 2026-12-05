// Registers the service worker (offline play) and tells the player when a new
// release has been downloaded: it starts with the next launch or a restart.
import { h } from './ui/dom.js';

export function setupOffline() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) showUpdateBanner();
  });
  navigator.serviceWorker.register('sw.js', { scope: './' })
    .then(() => navigator.serviceWorker.ready)
    .then((registration) => registration.active?.postMessage({ type: 'precache', urls: loadedFiles() }))
    .catch((error) => console.info('Service worker not registered:', error.message));
}

// Fonts load only when a glyph needs them; cache them all for offline play.
const FONTS = ['TwemojiCountryFlags.woff2',
  ...[600, 800].flatMap((w) => ['latin', 'latin-ext', 'cyrillic'].map((s) => `unbounded-${s}-${w}-normal.woff2`)),
  ...[400, 500, 600, 700].flatMap((w) => ['latin', 'latin-ext', 'cyrillic'].map((s) => `onest-${s}-${w}-normal.woff2`))];

// Everything this page has loaded from its own site, plus the page itself.
function loadedFiles() {
  const own = performance.getEntriesByType('resource').map((entry) => entry.name)
    .filter((url) => new URL(url).origin === window.location.origin && !url.endsWith('sw.js'));
  const base = new URL('./', window.location.href).href;
  return [...new Set([base, `${base}manifest.webmanifest`, `${base}icons/apple-touch-icon.png`, ...FONTS.map((file) => `${base}fonts/${file}`), ...own])];
}

function showUpdateBanner() {
  if (document.getElementById('update-banner')) return;
  const banner = h('div', { id: 'update-banner', class: 'update-banner', role: 'status' },
    h('span', {}, 'Завантажено нову версію гри'),
    h('button', { class: 'btn btn-primary', onClick: () => window.location.reload() }, 'Перезапустити'),
    h('button', { class: 'btn', 'aria-label': 'Пізніше', onClick: () => banner.remove() }, '✕'));
  document.body.appendChild(banner);
}
