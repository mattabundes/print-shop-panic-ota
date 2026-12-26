const CACHE_NAME = 'psp-ios-v6.14';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './version.json',
  './js/audio.js',
  './js/shop-engine.js',
  './js/ups-engine.js',
  './js/mini-game.js',
  './js/game.js'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
