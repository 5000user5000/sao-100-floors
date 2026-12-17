// Cache only the assets needed by the local single-player floor.
const cacheName = 'floor-084-v1.0.0';
const local = new URL('./', self.location.href);
const sharedLogin = new URL('../../shared/link-start-login.js', local);
// Shell revision 1.0.2: refresh mission prompts and collection progress while retaining cached CDN dependencies.
const shell = [
  './', './index.html', './floor.css', './runtime/index.js',
  './runtime/floor.config.js', './runtime/topology.js', './runtime/environment.js',
  './runtime/kitbash-zones.js', './runtime/combat-ai.js', './runtime/controls-camera.js',
  './runtime/hud-audio.js', sharedLogin.href,
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key =>
    key.startsWith('floor-084-v') && key !== cacheName).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const own = url.href.startsWith(local.href) || url.href === sharedLogin.href;
  const dependency = url.origin === 'https://cdn.jsdelivr.net' &&
    /^\/npm\/(?:three@0\.187\.0\/|@dimforge\/rapier3d-compat@0\.21\.0\/)/.test(url.pathname);
  if (!own && !dependency) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = request.mode === 'navigate' ? new URL('./index.html', local).href : request;
    if (request.mode !== 'navigate') {
      const existing = await cache.match(key);
      if (existing) return existing;
    }
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(key, response.clone());
      return response;
    } catch (error) {
      const existing = await cache.match(key);
      if (existing) return existing;
      throw error;
    }
  })());
});
