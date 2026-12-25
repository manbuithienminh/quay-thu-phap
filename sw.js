/* Giữ app chạy được khi mất mạng. Khi sửa file app, tăng số phiên bản này lên. */
var V = 'quay-15';
var FILES = ['./', 'index.html', 'style.css', 'core.js', 'app.js', 'banks.js', 'labels.js', 'icons.js', 'lib-jsqr.js', 'lib-qrcode.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'f-phudu-latin.woff2', 'f-phudu-latin-ext.woff2', 'f-phudu-vietnamese.woff2',
  'f-onest-latin-500.woff2', 'f-onest-latin-600.woff2', 'f-onest-latin-800.woff2', 'f-onest-latin-ext-500.woff2', 'f-onest-latin-ext-600.woff2', 'f-onest-latin-ext-800.woff2', 'f-onest-vietnamese-500.woff2', 'f-onest-vietnamese-600.woff2', 'f-onest-vietnamese-800.woff2'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x.indexOf('quay-') === 0 && x !== V; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('message', function (e) { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(function (c) { return c.match(e.request, { ignoreSearch: true }).then(function (r) { return r || fetch(e.request); }); }));
});
