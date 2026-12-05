// Hash router: "#/club" -> route "/club"; "#/new/2" -> route "/new" with param "2";
// "#/player/p1/stats" -> params "p1", "stats".
const routes = new Map();
let fallbackPath = '/';
let renderToken = 0;

export function route(path, render) {
  routes.set(path, render);
}

export function navigate(path) {
  if (location.hash === `#${path}`) renderCurrent();
  else location.hash = path;
}

// Changes the address without triggering another render.
export function replaceRoute(path) {
  history.replaceState(null, '', `#${path}`);
}

export function startRouter(defaultPath) {
  fallbackPath = defaultPath;
  window.addEventListener('hashchange', renderCurrent);
  renderCurrent();
}

async function renderCurrent() {
  const token = ++renderToken;
  const [path, ...params] = parseHash(location.hash);
  const render = routes.get(path) || routes.get(fallbackPath);
  try {
    const view = await render(...params);
    if (token !== renderToken) return;
    document.getElementById('app').replaceChildren(view);
    window.scrollTo(0, 0);
  } catch (error) {
    console.error(error);
    window.__showError?.(error.message || String(error));
  }
}

function parseHash(hash) {
  const parts = hash.replace(/^#\/?/, '').split('/');
  return [`/${parts[0] || ''}`, parts[1], parts[2]];
}
