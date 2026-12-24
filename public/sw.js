// Önce ağ, ağ yoksa son kopya.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    const depo = await caches.open('v1');
    try {
      const r = await fetch(e.request);
      if (r.ok) await depo.put(u.origin + u.pathname, r.clone());
      return r;
    } catch { return (await depo.match(u.origin + u.pathname)) || Response.error(); }
  })());
});
