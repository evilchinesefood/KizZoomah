// Keeps a copy of the game so it opens without a connection. The network is
// always tried first, so a new version shows up on the next visit.
const CACHE = 'mariazuma';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/path.js', 'js/tracks.js', 'js/levels.js', 'js/engine.js', 'js/orbs.js', 'js/kizzy.js',
  'js/scenery.js', 'js/render.js', 'js/synth.js', 'js/songs.js', 'js/audio.js', 'js/main.js',
  'fonts/fraunces-650.woff2', 'fonts/outfit-500.woff2', 'fonts/outfit-700.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || Response.error()))
  );
});
