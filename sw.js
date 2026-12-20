// Mamin app helper: lets the app install, and shows a friendly page when there's no internet.
// Everything else always comes fresh from the internet (nothing old gets stuck).
var CACHE = 'mamin-app-v1', OFFLINE = '/app/offline.html';
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll([OFFLINE, '/icon-192.png']); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.mode !== 'navigate' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).catch(function () { return caches.match(OFFLINE); }));
});
