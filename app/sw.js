// Offline cache for newer browsers. Version and file list are filled in by build.js.
var VERSION = 'tr-caedd8abfb';
var FILES = ["./","index.html","app.js","app.css","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png","i18n/de.json","i18n/es.json","i18n/fr.json","i18n/it.json","i18n/pt.json","i18n/vi.json"];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(e.request);
  }));
});
