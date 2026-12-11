const CACHE = 'mothakkira-v2';
const SHELL = ['./', './index.html', './app.css', './app.bundle.js', './pdf.min.mjs', './pdf.worker.min.mjs',
  './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const NETWORK_FIRST = /(\.html$|\/$|\.js$|\.mjs$|\.css$|manifest\.webmanifest$)/;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // only cache responses that actually succeeded, so a partial deploy can never be precached
    await Promise.all(SHELL.map(async (u) => {
      try {
        const res = await fetch(new Request(u, { cache: 'reload' }));
        if (res && res.ok) await c.put(u, res.clone());
      } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const networkFirst = NETWORK_FIRST.test(url.pathname) || req.mode === 'navigate';
  if (networkFirst) {
    // always try the network for code and pages; fall back to cache only when offline
    e.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-store' });
        if (res && res.ok) {
          const c = await caches.open(CACHE);
          c.put(req, res.clone()).catch(() => {});
        }
        return res;
      } catch (err) {
        const hit = await caches.match(req);
        if (hit) return hit;
        const shell = await caches.match('./index.html');
        if (shell) return shell;
        throw err;
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res && res.ok) {
      const c = await caches.open(CACHE);
      c.put(req, res.clone()).catch(() => {});
    }
    return res;
  })());
});
