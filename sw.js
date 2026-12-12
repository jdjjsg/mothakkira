/* the app's worker: makes the site installable, keeps the shell on the phone so it
   opens without a network, and receives a pdf shared into the app from another app.
   nothing here uploads anything: a shared file is parked in a local cache and read
   straight back by the page. */
const SHELL_CACHE = 'mothakkira-shell-v4';
const SHARE_CACHE = 'mothakkira-share';
const SHELL = ['./', './index.html', './manifest.webmanifest', './pdf.min.mjs', './pdf.worker.min.mjs', './icon-192-v4.png', './icon-512-v4.png', './hero-pen.webp', './hero-mark-v3.webp', './hero-pen-lg.webp'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(SHELL_CACHE);
    // best effort: one missing file must not stop the worker from installing
    await Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== SHARE_CACHE).map((k) => caches.delete(k)));
    } catch (err) {}
    try { await self.clients.claim(); } catch (err) {}
  })());
});

async function takeShare(event) {
  const url = new URL(event.request.url);
  const id = 'sh' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  try {
    const form = await event.request.formData();
    let file = form.get('pdf') || form.get('file') || form.get('files');
    if (!file && form.values) { for (const v of form.values()) { if (v && typeof v === 'object' && v.name) { file = v; break; } } }
    if (file && file.name) {
      const cache = await caches.open(SHARE_CACHE);
      const headers = { 'content-type': file.type || 'application/pdf', 'x-file-name': encodeURIComponent(file.name) };
      // the key must live inside the app's scope, not at the domain root
      const key = new URL('__share/' + id, self.registration.scope).href;
      await cache.put(key, new Response(file, { headers }));
    }
    // if the app is already open, give it the file directly and let it import at once
    try {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const target = wins.find((c) => c.url.indexOf(self.registration.scope) === 0);
      if (target && file && file.name) {
        target.postMessage({ type: 'share-in', id });
        try { await target.focus(); } catch (e) {}
        return new Response('<!doctype html><meta charset="utf-8"><title>تم</title><body style="font-family:system-ui;padding:26px;color:#1e1c19;background:#fffdf8">تم استلام الملف، والتطبيق يفتحه الآن.</body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    } catch (e) {}
    return Response.redirect(new URL('./index.html?share=' + id, url).href, 303);
  } catch (err) {
    return Response.redirect(new URL('./index.html?share=err', url).href, 303);
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method === 'POST' && url.pathname.endsWith('/share-target')) { event.respondWith(takeShare(event)); return; }
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  // pages and the entry html: always ask the network first, so a new build lands at once
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) { const c = await caches.open(SHELL_CACHE); c.put(req, fresh.clone()); }
        return fresh;
      } catch (err) {
        const hit = await caches.match(req, { ignoreSearch: true });
        return hit || (await caches.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  // everything else: serve from the phone when we have it, refresh in the background
  event.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) {
      event.waitUntil((async () => {
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) { const c = await caches.open(SHELL_CACHE); c.put(req, fresh.clone()); }
        } catch (err) {}
      })());
      return hit;
    }
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) { const c = await caches.open(SHELL_CACHE); c.put(req, fresh.clone()); }
      return fresh;
    } catch (err) {
      return Response.error();
    }
  })());
});
