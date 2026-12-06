const CACHE = 'fullbody-v2';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './app.js',
  './manifest.webmanifest',
  './img/icon.jpg',
  './img/icon-180.png',
  './img/icon-192.png',
  './img/icon-512.png',
  './img/db-row.jpg',
  './img/bench-press.jpg',
  './img/lat-pulldown.jpg',
  './img/ohp.jpg',
  './img/hammer-curl.jpg',
  './img/db-french-press.jpg',
  './img/leg-press.jpg',
  './img/leg-extension.jpg',
  './img/incline-db-press.jpg',
  './img/reverse-curl.jpg',
  './img/leg-curl.jpg',
  './img/good-morning.jpg',
  './img/upright-row.jpg',
  './img/preacher-curl.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) {
        // Фоновое обновление для свежей версии при наличии сети
        fetch(event.request).then(res => {
          if (res && res.ok) caches.open(CACHE).then(c => c.put(event.request, res));
        }).catch(() => {});
        return cached;
      }
      return fetch(event.request).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(event.request, copy));
        }
        return res;
      }).catch(() => {
        if (event.request.mode === 'navigate') return caches.match('./index.html');
      });
    })
  );
});
