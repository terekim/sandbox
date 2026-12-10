// Odd Jobs: everything is cached on first visit so the game runs offline.
// Bump VERSION whenever a file changes.
const VERSION = 'oddjobs-3';
const FILES = [
  './', './index.html', './manifest.json',
  './js/press.js', './js/ink.js', './js/cast.js', './js/audio.js', './js/engine.js',
  './js/games-core.js', './js/games-a.js', './js/games-b.js', './js/games-c.js', './js/games-boss.js',
  './fonts/anton.woff2', './fonts/spacemono.woff2', './fonts/marker.woff2',
  './cast/cast.json',
  './cast/f01.webp', './cast/f02.webp', './cast/f03.webp', './cast/f04.webp', './cast/f05.webp', './cast/f06.webp', './cast/f07.webp', './cast/f08.webp', './cast/f09.webp', './cast/f10.webp', './cast/f11.webp', './cast/f12.webp', './cast/f13.webp', './cast/f14.webp',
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
