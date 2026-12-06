/* خدمة العمل بدون إنترنت */
var V = 'ayah-v18';
var ASSETS = [
  './', './index.html', './app.css', './app.js', './reciters-offline.js', './reciters-extra.js', './font.js',
  './quran-a.js', './quran-b.js', './quran-c.js', './quran-d.js', './quran-e.js', './quran-f.js', './quran-g.js', './quran.js', './quran-layout.js', './quran-themes.js', './quran-tajweed.js',
  './manifest.webmanifest', './icon.svg'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return Promise.all(ASSETS.map(function (u) { return c.add(new Request(u, { cache: 'no-store' })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  if (req.url.indexOf('static.qurancdn.com') > -1 || req.destination === 'font') {
    e.respondWith(caches.open(V).then(function (c) {
      return c.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; });
      });
    }));
    return;
  }
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache: 'no-store' }).then(function (res) {
      if (res && res.ok) { var c = res.clone(); caches.open(V).then(function (cc) { cc.put('./index.html', c); }); }
      return res;
    }).catch(function () { return caches.match('./index.html').then(function (r) { return r || fetch(req); }); }));
    return;
  }
  if (/\.(?:html|css|js)$/.test(url.pathname)) {
    e.respondWith(fetch(req, { cache: 'no-store' }).then(function (res) {
      if (res && res.ok) { var c = res.clone(); caches.open(V).then(function (cc) { cc.put(req, c); }); }
      return res;
    }).catch(function () { return caches.match(req); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(V).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () { return caches.match('./index.html'); });
  }));
});
