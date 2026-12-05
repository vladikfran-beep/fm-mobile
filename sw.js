// Offline support. Every release has its own cache, filled on the fly: the
// app loads all of its modules at start, so after one online start the whole
// game works without network. A new release (new VERSION) starts a fresh
// cache and drops the old one, so files of two versions are never mixed.
// VERSION must equal APP_VERSION in js/version.js.
const VERSION = '0.11.0';
const CACHE = `fm-mobile-${VERSION}`;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('fm-mobile-') && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

// The first visit loads the game before this worker controls the page: the
// page then sends the list of files it loaded, and they are stored here.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'precache') event.waitUntil(precache(event.data.urls));
});

async function precache(urls) {
  const cache = await caches.open(CACHE);
  await Promise.all(urls.map(async (url) => {
    if (new URL(url).origin !== self.location.origin || await cache.match(url, { ignoreSearch: true })) return;
    const response = await fetch(url, { cache: 'no-cache' });
    if (response.ok && !response.redirected) await cache.put(url, response);
  }));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(cacheFirst(request));
});

// Pages are stored under the app's root URL (index.html is the only page).
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const key = request.mode === 'navigate' ? new URL('./', self.location).href : request.url;
  const cached = await cache.match(key, { ignoreSearch: true });
  if (cached) return cached;
  // Revalidate with the server so a fresh release is not mixed with files
  // still sitting in the browser's HTTP cache.
  const response = await fetch(key, { cache: 'no-cache' });
  if (response.ok && !response.redirected) await cache.put(key, response.clone());
  return response;
}
