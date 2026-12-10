// Odd Jobs: everything is cached on first visit so the game runs offline.
// Bump VERSION whenever a file changes.
const VERSION = 'oddjobs-1';
const FILES = [
  './', './index.html', './manifest.json',
  './js/ink.js', './js/audio.js', './js/engine.js',
  './js/games-core.js', './js/games-a.js', './js/games-b.js', './js/games-c.js', './js/games-boss.js',
  './fonts/bagel-fat-one.woff2', './fonts/rubik.woff2',
  './img/icon-180.png', './img/icon-192.png', './img/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache first, refresh in the background: instant starts, works with no signal.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((hit) => {
        const fresh = fetch(req).then((r) => {
          if (r && r.ok) cache.put(req, r.clone());
          return r;
        }).catch(() => hit || cache.match('./index.html'));
        return hit || fresh;
      })
    )
  );
});
