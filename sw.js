// Keeps a copy of the game so it opens without a connection. The network is
// always tried first, so a new version shows up on the next visit.
const CACHE = 'kizzoomah-2.2.3';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'css/scrapbook.css', 'css/settings.css',
  'js/path.js', 'js/tracks.js', 'js/levels.js', 'js/engine.js', 'js/orbs.js', 'js/kizzy.js',
  'js/scenery.js', 'js/home.js', 'js/render.js', 'js/synth.js', 'js/songs.js', 'js/audio.js', 'js/progress.js', 'js/wardrobe.js', 'js/scrapbook.js', 'js/settings.js', 'js/main.js',
  'fonts/fraunces-650.woff2', 'fonts/outfit-500.woff2', 'fonts/outfit-700.woff2',
  'art/kizzy-face.webp', 'art/kizzy-body.webp',
  'icons/icon-64.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];
const assets = new Set(FILES.map((file) => new URL(file, self.location.href).href));

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map(file => new Request(file, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim().then(() => Promise.all(['kizzoomah-v3', 'kizzoomah-2.0.0', 'kizzoomah-2.2.0', 'kizzoomah-2.2.1', 'kizzoomah-2.2.2'].map(key => caches.delete(key)))));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  url.search = '';
  url.hash = '';
  if (e.request.method !== 'GET' || !assets.has(url.href)) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((res) => {
      if (res.ok && !res.redirected && e.request.url === url.href) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(url.href, copy)));
      }
      return res;
    }).catch(async () => {
      // The host varies responses by browser and compression. The installed
      // game's static files are identical for every player.
      const cache = await caches.open(CACHE);
      return (await cache.match(url.href, { ignoreVary: true })) || Response.error();
    })
  );
});
